import type { IncomingMessage, ServerResponse } from 'node:http';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSessionFromReq } from './_lib/crypto.js';
import { checkRateLimit, getClientIp } from './_lib/rateLimit.js';
import { readJsonBody, sendJson } from './_lib/validate.js';

function getServerS3(): { client: S3Client; endpoint: string; bucket: string } | null {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  if (!endpoint || !accessKeyId || !secretAccessKey) return null;
  const region = process.env.S3_REGION?.trim() || 'ap-southeast-1';
  const bucket = process.env.S3_BUCKET?.trim() || 'waslo-menu-media';
  return {
    endpoint,
    bucket,
    client: new S3Client({
      endpoint,
      region,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
    }),
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const ownerSession = getSessionFromReq(req, 'waslo_owner_session', 'owner');
    const adminSession = getSessionFromReq(req, 'waslo_admin_session', 'admin');
    if (!ownerSession && !adminSession) {
      sendJson(res, 401, { error: 'Authentication required for image upload.' });
      return;
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(`upload:${ip}`, 30, 10 * 60 * 1000)) {
      sendJson(res, 429, { error: 'Upload rate limit exceeded.' });
      return;
    }

    const body = await readJsonBody<{ dataUrl?: string; itemCode?: string }>(req, 200_000);
    const dataUrl = String(body.dataUrl || '').trim();
    const prefix = 'data:image/webp;base64,';
    if (!dataUrl.startsWith(prefix)) {
      sendJson(res, 400, { error: 'Only WebP images are permitted.' });
      return;
    }

    const rawBuf = Buffer.from(dataUrl.slice(prefix.length), 'base64');
    if (rawBuf.length === 0 || rawBuf.length > 100 * 1024) {
      sendJson(res, 400, { error: 'Image must be non-empty and under 100 KB.' });
      return;
    }

    // Verify RIFF....WEBP magic bytes
    if (
      rawBuf.length < 12 ||
      rawBuf.subarray(0, 4).toString('ascii') !== 'RIFF' ||
      rawBuf.subarray(8, 12).toString('ascii') !== 'WEBP'
    ) {
      sendJson(res, 400, { error: 'Invalid WebP file signature.' });
      return;
    }

    const safeCode = (String(body.itemCode || 'dish').toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'dish').slice(0, 24);
    const s3 = getServerS3();
    if (!s3) {
      sendJson(res, 200, { url: dataUrl, sizeBytes: rawBuf.length, storedInCloud: false });
      return;
    }

    const scope = ownerSession?.restaurantId || 'admin';
    const key = `dishes/${scope.replace(/[^a-z0-9_-]/gi, '')}/${safeCode}-${Date.now()}.webp`;

    await s3.client.send(
      new PutObjectCommand({
        Bucket: s3.bucket,
        Key: key,
        Body: rawBuf,
        ContentType: 'image/webp',
      })
    );

    const cleanEndpoint = s3.endpoint.replace(/\/+$/, '');
    sendJson(res, 200, {
      url: `${cleanEndpoint}/${s3.bucket}/${key}`,
      sizeBytes: rawBuf.length,
      storedInCloud: true,
    });
  } catch (err) {
    if ((err as Error).message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Image payload too large' });
      return;
    }
    sendJson(res, 500, { error: 'Upload failed' });
  }
}
