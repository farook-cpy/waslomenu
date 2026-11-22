import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { compressImageToWebP } from '../utils/imageCompressor';

const S3_ENDPOINT = import.meta.env.VITE_S3_ENDPOINT as string | undefined;
const S3_ACCESS_KEY = import.meta.env.VITE_S3_ACCESS_KEY_ID as string | undefined;
const S3_SECRET_KEY = import.meta.env.VITE_S3_SECRET_ACCESS_KEY as string | undefined;
const S3_REGION = (import.meta.env.VITE_S3_REGION as string | undefined) || 'ap-southeast-1';
const S3_BUCKET = (import.meta.env.VITE_S3_BUCKET as string | undefined) || 'waslo-menu-media';

function getS3Client(): S3Client | null {
  if (!S3_ENDPOINT || !S3_ACCESS_KEY || !S3_SECRET_KEY) return null;
  return new S3Client({
    endpoint: S3_ENDPOINT.trim(),
    region: S3_REGION.trim(),
    credentials: {
      accessKeyId: S3_ACCESS_KEY.trim(),
      secretAccessKey: S3_SECRET_KEY.trim(),
    },
    forcePathStyle: true,
  });
}

/**
 * Compresses a dish photo to <80KB WebP and uploads it to Neon S3 Object Storage.
 * Falls back to the compact WebP data URL if the browser cannot reach S3 directly.
 */
export async function uploadDishImage(
  file: File,
  itemCode: string
): Promise<{ url: string; sizeBytes: number; storedInCloud: boolean }> {
  const { dataUrl, sizeBytes } = await compressImageToWebP(file);
  const client = getS3Client();

  if (client && S3_ENDPOINT) {
    try {
      const res = await fetch(dataUrl);
      const buffer = new Uint8Array(await res.arrayBuffer());
      const key = `dishes/${itemCode.toLowerCase()}-${Date.now()}.webp`;

      await client.send(
        new PutObjectCommand({
          Bucket: S3_BUCKET,
          Key: key,
          Body: buffer,
          ContentType: 'image/webp',
        })
      );

      const cleanEndpoint = S3_ENDPOINT.replace(/\/+$/, '');
      return {
        url: `${cleanEndpoint}/${S3_BUCKET}/${key}`,
        sizeBytes,
        storedInCloud: true,
      };
    } catch {
      // Fallback cleanly to compressed WebP data URL
    }
  }

  return { url: dataUrl, sizeBytes, storedInCloud: false };
}
