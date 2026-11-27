import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  clearSessionCookie,
  getSessionFromReq,
  hashSecret,
  setSessionCookie,
  signSession,
  verifySecret,
} from './_lib/crypto.js';
import { getDb } from './_lib/db.js';
import { checkRateLimit, getClientIp } from './_lib/rateLimit.js';
import { isSafeImageUrl, readJsonBody, sendJson } from './_lib/validate.js';

const ADMIN_COOKIE = 'waslo_admin_session';

async function getAdminPasscodeStored(sql: ReturnType<typeof getDb>): Promise<string | null> {
  try {
    const rows = await sql`SELECT value FROM app_settings WHERE key = 'super_admin_passcode' LIMIT 1`;
    if (rows.length > 0 && rows[0].value) return String(rows[0].value);
  } catch {
    // Table may not exist yet before migration
  }
  const envPin = process.env.SUPER_ADMIN_PASSCODE?.trim();
  return envPin || null;
}

async function listAllTenants(sql: ReturnType<typeof getDb>) {
  const [restRows, menuRows, loyaltyRows, feedbackRows] = await Promise.all([
    sql`SELECT id, status, owner_name, owner_username, hub_config, created_at FROM restaurants ORDER BY created_at DESC`,
    sql`SELECT id, restaurant_id, code, name, regional_name, description, category, is_veg, is_bestseller, available, image_url, portions FROM menu_items`,
    sql`SELECT customer_id, restaurant_id, name, email, stamps, redeemed_count, updated_at FROM loyalty_profiles`,
    sql`SELECT id, restaurant_id, table_number, customer_name, rating, message, resolved, created_at FROM feedback_entries ORDER BY created_at DESC`,
  ]);

  return restRows.map((r) => ({
    id: String(r.id),
    status: r.status as 'active' | 'suspended',
    ownerName: String(r.owner_name),
    ownerUsername: String(r.owner_username),
    ownerPassword: '', // Never returned to the browser
    createdAt: String(r.created_at),
    hubConfig: r.hub_config,
    menuItems: menuRows
      .filter((m) => m.restaurant_id === r.id)
      .map((m) => ({
        id: m.id,
        code: m.code,
        name: m.name,
        regionalName: m.regional_name,
        description: m.description ?? undefined,
        category: m.category,
        isVeg: m.is_veg,
        isBestseller: m.is_bestseller,
        available: m.available,
        imageUrl: m.image_url ?? '',
        portions: m.portions,
      })),
    loyaltyProfiles: loyaltyRows
      .filter((l) => l.restaurant_id === r.id)
      .map((l) => ({
        customerId: l.customer_id,
        name: l.name,
        email: l.email,
        passcode: '',
        stamps: l.stamps,
        redeemedCount: l.redeemed_count,
        updatedAt: String(l.updated_at),
      })),
    feedbackEntries: feedbackRows
      .filter((f) => f.restaurant_id === r.id)
      .map((f) => ({
        id: f.id,
        tableNumber: f.table_number,
        customerName: f.customer_name ?? undefined,
        rating: f.rating,
        message: f.message,
        resolved: f.resolved,
        createdAt: String(f.created_at),
      })),
    auditLogs: [],
  }));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const sql = getDb();

    if (req.method === 'GET') {
      const sess = getSessionFromReq(req, ADMIN_COOKIE, 'admin');
      if (!sess) {
        sendJson(res, 200, { unlocked: false, restaurants: [] });
        return;
      }
      const restaurants = await listAllTenants(sql);
      sendJson(res, 200, { unlocked: true, restaurants });
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const action = url.searchParams.get('action') || '';
    if (action === 'lock') {
      clearSessionCookie(req, res, ADMIN_COOKIE);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (action === 'unlock') {
      const ip = getClientIp(req);
      if (!checkRateLimit(`admin-unlock:${ip}`, 5, 15 * 60 * 1000)) {
        sendJson(res, 429, { error: 'Too many passcode attempts. Try again in 15 minutes.' });
        return;
      }

      const body = await readJsonBody<{ pin?: string }>(req, 4_000);
      const pin = String(body.pin || '').trim();
      const stored = await getAdminPasscodeStored(sql);
      if (!stored) {
        sendJson(res, 503, { error: 'Super Admin passcode is not configured on the server.' });
        return;
      }

      if (!verifySecret(pin, stored)) {
        sendJson(res, 401, { error: 'Incorrect 6-digit passcode.' });
        return;
      }

      const token = signSession({ role: 'admin' });
      setSessionCookie(req, res, ADMIN_COOKIE, token);
      const restaurants = await listAllTenants(sql);
      sendJson(res, 200, { unlocked: true, restaurants });
      return;
    }

    // All remaining admin actions require valid admin cookie
    const sess = getSessionFromReq(req, ADMIN_COOKIE, 'admin');
    if (!sess) {
      sendJson(res, 401, { error: 'Super Admin authentication required.' });
      return;
    }

    const body = await readJsonBody<Record<string, unknown>>(req, 200_000);

    if (action === 'updatePasscode') {
      const newPin = String(body.newPin || '').trim();
      if (!/^\d{6}$/.test(newPin)) {
        sendJson(res, 400, { error: 'Passcode must be exactly 6 digits.' });
        return;
      }
      const hashed = hashSecret(newPin);
      await sql`
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        INSERT INTO app_settings (key, value, updated_at)
        VALUES ('super_admin_passcode', ${hashed}, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
      `;
      sendJson(res, 200, { ok: true });
      return;
    }

    if (action === 'addRestaurant') {
      const restaurantName = String(body.restaurantName || '').trim();
      const ownerUsername = String(body.ownerUsername || '').trim();
      const ownerPassword = String(body.ownerPassword || '');
      if (!restaurantName || !ownerUsername || ownerPassword.length < 4) {
        sendJson(res, 400, { error: 'Restaurant name, username, and password (4+ chars) are required.' });
        return;
      }
      const id = `rest-${Date.now()}`;
      const initials =
        restaurantName.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'WS';
      const slug =
        String(body.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') || `outlet-${Date.now()}`;

      const hubConfig = {
        restaurantName,
        slug,
        tagline: String(body.tagline || '').trim(),
        city: String(body.city || 'Kerala, India').trim(),
        isOpen: true,
        coverImageUrl: '',
        logoInitials: initials,
        brandColor: '#B8FF00',
        wifiSsid: String(body.wifiSsid || '').trim(),
        wifiPassword: String(body.wifiPassword || '').trim(),
        googleReviewUrl: '',
        loyaltyGoal: 6,
        loyaltyRewardText: 'Free Signature Item',
        qrStyle: 'fluid',
        onboardingCompleted: false,
        enabledActions: { loyalty: true, menu: true, wifi: true, review: true, feedback: true, games: true },
        theme: 'light',
      };

      await sql`
        INSERT INTO restaurants (id, status, owner_name, owner_username, owner_password, hub_config)
        VALUES (${id}, 'active', ${String(body.ownerName || 'Owner').trim()}, ${ownerUsername}, ${hashSecret(ownerPassword)}, ${JSON.stringify(hubConfig)}::jsonb)
      `;
      const restaurants = await listAllTenants(sql);
      sendJson(res, 201, { id, restaurants });
      return;
    }

    if (action === 'updateRestaurant') {
      const restaurantId = String(body.restaurantId || '');
      const updates = (body.updates || {}) as Record<string, unknown>;
      if (!isSafeImageUrl(updates.logoUrl as string)) {
        sendJson(res, 400, { error: 'Invalid logo URL.' });
        return;
      }
      const rows = await sql`SELECT id, owner_password, hub_config FROM restaurants WHERE id = ${restaurantId} LIMIT 1`;
      if (rows.length === 0) {
        sendJson(res, 404, { error: 'Restaurant not found.' });
        return;
      }
      const curHub = rows[0].hub_config as Record<string, unknown>;
      const nextHub = {
        ...curHub,
        restaurantName: String(updates.restaurantName || curHub.restaurantName).trim(),
        slug: String(updates.slug || curHub.slug).trim(),
        city: String(updates.city || curHub.city).trim(),
        tagline: updates.tagline !== undefined ? String(updates.tagline).trim() : curHub.tagline,
        logoInitials: updates.logoInitials ? String(updates.logoInitials).trim().toUpperCase().slice(0, 3) : curHub.logoInitials,
        logoUrl: updates.logoUrl !== undefined ? updates.logoUrl : curHub.logoUrl,
        brandColor: updates.brandColor || curHub.brandColor,
      };
      const newPass = String(updates.ownerPassword || '');
      const passwordToStore = newPass ? hashSecret(newPass) : String(rows[0].owner_password);

      await sql`
        UPDATE restaurants
        SET owner_name = ${String(updates.ownerName || '').trim()},
            owner_username = ${String(updates.ownerUsername || '').trim()},
            owner_password = ${passwordToStore},
            hub_config = ${JSON.stringify(nextHub)}::jsonb
        WHERE id = ${restaurantId}
      `;
      const restaurants = await listAllTenants(sql);
      sendJson(res, 200, { restaurants });
      return;
    }

    if (action === 'toggleStatus') {
      const restaurantId = String(body.restaurantId || '');
      await sql`
        UPDATE restaurants
        SET status = CASE WHEN status = 'active' THEN 'suspended' ELSE 'active' END
        WHERE id = ${restaurantId}
      `;
      const restaurants = await listAllTenants(sql);
      sendJson(res, 200, { restaurants });
      return;
    }

    if (action === 'deleteRestaurant') {
      const restaurantId = String(body.restaurantId || '');
      const countRows = await sql`SELECT count(*)::int AS n FROM restaurants`;
      if (Number(countRows[0].n) <= 1) {
        sendJson(res, 400, { error: 'Cannot delete the last remaining restaurant.' });
        return;
      }
      await sql`DELETE FROM restaurants WHERE id = ${restaurantId}`;
      const restaurants = await listAllTenants(sql);
      sendJson(res, 200, { restaurants });
      return;
    }

    if (action === 'impersonate') {
      const restaurantId = String(body.restaurantId || '');
      const token = signSession({ role: 'admin', restaurantId, impersonating: true });
      setSessionCookie(req, res, ADMIN_COOKIE, token);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (action === 'exitImpersonation') {
      const token = signSession({ role: 'admin', impersonating: false });
      setSessionCookie(req, res, ADMIN_COOKIE, token);
      sendJson(res, 200, { ok: true });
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
