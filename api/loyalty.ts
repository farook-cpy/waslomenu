import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  clearSessionCookie,
  getSessionFromReq,
  hashSecret,
  isHashedSecret,
  randomLoyaltyId,
  setSessionCookie,
  signSession,
  verifySecret,
} from './_lib/crypto.js';
import { getDb } from './_lib/db.js';
import { checkRateLimit, getClientIp } from './_lib/rateLimit.js';
import { readJsonBody, sendJson } from './_lib/validate.js';

const COOKIE_NAME = 'waslo_customer_session';

function sanitizeProfile(row: Record<string, unknown>) {
  return {
    customerId: String(row.customer_id),
    name: String(row.name),
    email: String(row.email),
    stamps: Number(row.stamps),
    redeemedCount: Number(row.redeemed_count),
    updatedAt: String(row.updated_at),
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const sql = getDb();

    if (req.method === 'GET') {
      const restaurantId = (url.searchParams.get('restaurantId') || '').trim();
      const session = getSessionFromReq(req, COOKIE_NAME, 'customer');
      if (!session || !session.customerId || (restaurantId && session.restaurantId !== restaurantId)) {
        sendJson(res, 200, { profile: null });
        return;
      }

      const rows = await sql`
        SELECT customer_id, name, email, stamps, redeemed_count, updated_at
        FROM loyalty_profiles
        WHERE customer_id = ${session.customerId} AND restaurant_id = ${session.restaurantId}
        LIMIT 1
      `;
      sendJson(res, 200, { profile: rows.length > 0 ? sanitizeProfile(rows[0]) : null });
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const action = url.searchParams.get('action') || '';
    if (action === 'logout') {
      clearSessionCookie(req, res, COOKIE_NAME);
      sendJson(res, 200, { ok: true });
      return;
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(`loyalty:${action}:${ip}`, 15, 10 * 60 * 1000)) {
      sendJson(res, 429, { error: 'Too many requests. Please wait a few minutes.' });
      return;
    }

    const body = await readJsonBody<{
      restaurantId?: string;
      name?: string;
      email?: string;
      passcode?: string;
    }>(req, 16_000);

    const restaurantId = String(body.restaurantId || '').trim();
    const cleanEmail = String(body.email || '').trim().toLowerCase().slice(0, 120);
    const cleanPasscode = String(body.passcode || '').trim();

    if (!restaurantId || !cleanEmail || cleanPasscode.length < 4) {
      sendJson(res, 400, { error: 'Valid restaurant, email, and 4+ char passcode are required.' });
      return;
    }

    if (action === 'register') {
      const cleanName = String(body.name || '').trim().slice(0, 80);
      if (!cleanName) {
        sendJson(res, 400, { error: 'Please enter your name.' });
        return;
      }

      const existing = await sql`
        SELECT customer_id FROM loyalty_profiles
        WHERE restaurant_id = ${restaurantId} AND LOWER(email) = ${cleanEmail}
        LIMIT 1
      `;
      if (existing.length > 0) {
        sendJson(res, 409, { error: 'An account with this email already exists. Please sign in.' });
        return;
      }

      const customerId = randomLoyaltyId();
      const passcodeHash = hashSecret(cleanPasscode);
      const inserted = await sql`
        INSERT INTO loyalty_profiles (customer_id, restaurant_id, name, email, passcode, stamps, redeemed_count)
        VALUES (${customerId}, ${restaurantId}, ${cleanName}, ${cleanEmail}, ${passcodeHash}, 1, 0)
        RETURNING customer_id, name, email, stamps, redeemed_count, updated_at
      `;

      const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await sql`
        INSERT INTO activity_logs (id, restaurant_id, action, summary)
        VALUES (${logId}, ${restaurantId}, 'LOYALTY_STAMP', ${`New loyalty card ${customerId} (${cleanName}) — 1st stamp`})
      `;

      const token = signSession({ role: 'customer', restaurantId, customerId });
      setSessionCookie(req, res, COOKIE_NAME, token);
      sendJson(res, 201, { profile: sanitizeProfile(inserted[0]) });
      return;
    }

    if (action === 'login') {
      const rows = await sql`
        SELECT customer_id, name, email, passcode, stamps, redeemed_count, updated_at
        FROM loyalty_profiles
        WHERE restaurant_id = ${restaurantId} AND LOWER(email) = ${cleanEmail}
        LIMIT 1
      `;
      if (rows.length === 0) {
        sendJson(res, 401, { error: 'Email or passcode did not match.' });
        return;
      }

      const row = rows[0] as Record<string, unknown>;
      const storedPass = String(row.passcode || '');
      if (!verifySecret(cleanPasscode, storedPass)) {
        sendJson(res, 401, { error: 'Email or passcode did not match.' });
        return;
      }

      if (!isHashedSecret(storedPass)) {
        await sql`
          UPDATE loyalty_profiles SET passcode = ${hashSecret(cleanPasscode)}
          WHERE customer_id = ${String(row.customer_id)}
        `;
      }

      const token = signSession({
        role: 'customer',
        restaurantId,
        customerId: String(row.customer_id),
      });
      setSessionCookie(req, res, COOKIE_NAME, token);
      sendJson(res, 200, { profile: sanitizeProfile(row) });
      return;
    }

    sendJson(res, 400, { error: 'Unknown action' });
  } catch (err) {
    if ((err as Error).message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Payload too large' });
      return;
    }
    sendJson(res, 500, { error: 'Internal server error' });
  }
}
