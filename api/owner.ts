import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  clearSessionCookie,
  getSessionFromReq,
  hashSecret,
  isHashedSecret,
  setSessionCookie,
  signSession,
  verifySecret,
} from './_lib/crypto.js';
import { getDb } from './_lib/db.js';
import { checkRateLimit, getClientIp } from './_lib/rateLimit.js';
import { isSafeHttpUrl, isSafeImageUrl, readJsonBody, sendJson } from './_lib/validate.js';

const OWNER_COOKIE = 'waslo_owner_session';
const ADMIN_COOKIE = 'waslo_admin_session';

function resolveOwnerAuth(req: IncomingMessage): { restaurantId: string; impersonating: boolean } | null {
  const adminSess = getSessionFromReq(req, ADMIN_COOKIE, 'admin');
  if (adminSess?.impersonating && adminSess.restaurantId) {
    return { restaurantId: adminSess.restaurantId, impersonating: true };
  }
  const ownerSess = getSessionFromReq(req, OWNER_COOKIE, 'owner');
  if (ownerSess?.restaurantId) {
    return { restaurantId: ownerSess.restaurantId, impersonating: false };
  }
  return null;
}

async function fetchFullTenant(sql: ReturnType<typeof getDb>, restaurantId: string) {
  const restRows = await sql`
    SELECT id, status, owner_name, owner_username, hub_config, created_at
    FROM restaurants
    WHERE id = ${restaurantId}
    LIMIT 1
  `;
  if (restRows.length === 0) return null;
  const r = restRows[0];

  const [menuRows, loyaltyRows, feedbackRows, logRows] = await Promise.all([
    sql`SELECT id, code, name, regional_name, description, category, is_veg, is_bestseller, available, image_url, portions FROM menu_items WHERE restaurant_id = ${restaurantId}`,
    sql`SELECT customer_id, name, email, stamps, redeemed_count, updated_at FROM loyalty_profiles WHERE restaurant_id = ${restaurantId}`,
    sql`SELECT id, table_number, customer_name, rating, message, resolved, created_at FROM feedback_entries WHERE restaurant_id = ${restaurantId} ORDER BY created_at DESC`,
    sql`SELECT id, action, summary, created_at FROM activity_logs WHERE restaurant_id = ${restaurantId} ORDER BY created_at DESC LIMIT 100`,
  ]);

  return {
    id: String(r.id),
    status: r.status as 'active' | 'suspended',
    ownerName: String(r.owner_name),
    ownerUsername: String(r.owner_username),
    ownerPassword: '',
    createdAt: String(r.created_at),
    hubConfig: r.hub_config,
    menuItems: menuRows.map((m) => ({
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
    loyaltyProfiles: loyaltyRows.map((l) => ({
      customerId: l.customer_id,
      name: l.name,
      email: l.email,
      passcode: '',
      stamps: l.stamps,
      redeemedCount: l.redeemed_count,
      updatedAt: String(l.updated_at),
    })),
    feedbackEntries: feedbackRows.map((f) => ({
      id: f.id,
      tableNumber: f.table_number,
      customerName: f.customer_name ?? undefined,
      rating: f.rating,
      message: f.message,
      resolved: f.resolved,
      createdAt: String(f.created_at),
    })),
    auditLogs: logRows.map((a) => ({
      id: a.id,
      action: a.action,
      summary: a.summary,
      timestamp: String(a.created_at),
    })),
  };
}

async function addLog(sql: ReturnType<typeof getDb>, restaurantId: string, action: string, summary: string) {
  const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await sql`
    INSERT INTO activity_logs (id, restaurant_id, action, summary)
    VALUES (${id}, ${restaurantId}, ${action}, ${summary})
  `;
  return { id, action, summary, timestamp: new Date().toISOString() };
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const sql = getDb();

    if (req.method === 'GET') {
      const auth = resolveOwnerAuth(req);
      if (!auth) {
        sendJson(res, 200, { restaurant: null, impersonating: false });
        return;
      }
      const tenant = await fetchFullTenant(sql, auth.restaurantId);
      if (!tenant || (tenant.status === 'suspended' && !auth.impersonating)) {
        clearSessionCookie(req, res, OWNER_COOKIE);
        sendJson(res, 200, { restaurant: null, impersonating: false });
        return;
      }
      sendJson(res, 200, { restaurant: tenant, impersonating: auth.impersonating });
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const action = url.searchParams.get('action') || '';
    if (action === 'logout') {
      clearSessionCookie(req, res, OWNER_COOKIE);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (action === 'login') {
      const ip = getClientIp(req);
      if (!checkRateLimit(`owner-login:${ip}`, 10, 10 * 60 * 1000)) {
        sendJson(res, 429, { error: 'Too many login attempts. Try again in 10 minutes.' });
        return;
      }

      const body = await readJsonBody<{ username?: string; password?: string }>(req, 8_000);
      const cleanUser = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!cleanUser || !password) {
        sendJson(res, 400, { error: 'Username and password are required.' });
        return;
      }

      const rows = await sql`
        SELECT id, status, owner_password
        FROM restaurants
        WHERE LOWER(owner_username) = ${cleanUser}
        LIMIT 1
      `;
      if (rows.length === 0 || !verifySecret(password, String(rows[0].owner_password || ''))) {
        sendJson(res, 401, { error: 'Invalid username or password.' });
        return;
      }
      if (rows[0].status === 'suspended') {
        sendJson(res, 403, { error: 'This outlet is currently suspended. Contact Waslo Admin.' });
        return;
      }

      const restaurantId = String(rows[0].id);
      if (!isHashedSecret(String(rows[0].owner_password || ''))) {
        await sql`UPDATE restaurants SET owner_password = ${hashSecret(password)} WHERE id = ${restaurantId}`;
      }

      const token = signSession({ role: 'owner', restaurantId });
      setSessionCookie(req, res, OWNER_COOKIE, token);
      const tenant = await fetchFullTenant(sql, restaurantId);
      sendJson(res, 200, { restaurant: tenant });
      return;
    }

    // All remaining actions require authenticated owner or impersonating admin
    const auth = resolveOwnerAuth(req);
    if (!auth) {
      sendJson(res, 401, { error: 'Authentication required.' });
      return;
    }
    const rid = auth.restaurantId;
    const body = await readJsonBody<Record<string, unknown>>(req, 200_000);

    if (action === 'updateHub') {
      const partial = (body.partial || {}) as Record<string, unknown>;
      if (!isSafeHttpUrl(partial.googleReviewUrl as string) || !isSafeImageUrl(partial.coverImageUrl as string) || !isSafeImageUrl(partial.logoUrl as string)) {
        sendJson(res, 400, { error: 'Invalid URL provided.' });
        return;
      }
      const social = partial.socialLinks as Record<string, string | undefined> | undefined;
      if (social) {
        for (const v of Object.values(social)) {
          if (v && (v.startsWith('javascript:') || v.startsWith('data:'))) {
            sendJson(res, 400, { error: 'Unsafe social link protocol.' });
            return;
          }
        }
      }

      const rows = await sql`SELECT hub_config FROM restaurants WHERE id = ${rid} LIMIT 1`;
      if (rows.length === 0) {
        sendJson(res, 404, { error: 'Restaurant not found.' });
        return;
      }
      const merged = { ...(rows[0].hub_config as Record<string, unknown>), ...partial };
      await sql`UPDATE restaurants SET hub_config = ${JSON.stringify(merged)}::jsonb WHERE id = ${rid}`;
      const log = await addLog(sql, rid, 'SETTINGS_UPDATE', 'Updated café settings');
      sendJson(res, 200, { hubConfig: merged, log });
      return;
    }

    if (action === 'updateProfile') {
      const ownerName = String(body.ownerName || '').trim().slice(0, 80);
      const restaurantName = String(body.restaurantName || '').trim().slice(0, 120);
      const city = String(body.city || '').trim().slice(0, 80);
      const tagline = String(body.tagline || '').trim().slice(0, 180);

      const rows = await sql`SELECT hub_config, owner_name FROM restaurants WHERE id = ${rid} LIMIT 1`;
      if (rows.length === 0) {
        sendJson(res, 404, { error: 'Restaurant not found.' });
        return;
      }
      const curHub = rows[0].hub_config as Record<string, unknown>;
      const nextHub = {
        ...curHub,
        restaurantName: restaurantName || curHub.restaurantName,
        city: city || curHub.city,
        tagline,
      };
      await sql`
        UPDATE restaurants
        SET owner_name = ${ownerName || String(rows[0].owner_name)}, hub_config = ${JSON.stringify(nextHub)}::jsonb
        WHERE id = ${rid}
      `;
      sendJson(res, 200, { ok: true });
      return;
    }

    if (action === 'addItem') {
      const item = (body.item || {}) as Record<string, unknown>;
      if (!isSafeImageUrl(item.imageUrl as string)) {
        sendJson(res, 400, { error: 'Invalid dish image URL.' });
        return;
      }
      const id = `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const code = String(item.code || 'D109').trim().toUpperCase().slice(0, 8);
      const name = String(item.name || '').trim().slice(0, 120);
      const regionalName = String(item.regionalName || name).trim().slice(0, 120);
      const category = String(item.category || 'Dosas & Tiffins');
      const isVeg = Boolean(item.isVeg);
      const isBestseller = Boolean(item.isBestseller);
      const available = item.available !== false;
      const imageUrl = String(item.imageUrl || '').trim();
      const portions = Array.isArray(item.portions) ? item.portions : [{ label: 'Regular', price: 100 }];

      if (!name || portions.length === 0) {
        sendJson(res, 400, { error: 'Dish name and portions are required.' });
        return;
      }

      await sql`
        INSERT INTO menu_items (id, restaurant_id, code, name, regional_name, description, category, is_veg, is_bestseller, available, image_url, portions)
        VALUES (${id}, ${rid}, ${code}, ${name}, ${regionalName}, ${String(item.description || '')}, ${category}, ${isVeg}, ${isBestseller}, ${available}, ${imageUrl}, ${JSON.stringify(portions)}::jsonb)
      `;
      const log = await addLog(sql, rid, 'DISH_ADDED', `Added ${code} ${name}`);
      sendJson(res, 201, {
        item: { id, code, name, regionalName, category, isVeg, isBestseller, available, imageUrl, portions },
        log,
      });
      return;
    }

    if (action === 'updatePrice') {
      const itemId = String(body.itemId || '');
      const portionIndex = Number(body.portionIndex);
      const newPrice = Math.max(1, Math.round(Number(body.newPrice) || 1));

      const rows = await sql`
        SELECT id, code, name, portions FROM menu_items
        WHERE id = ${itemId} AND restaurant_id = ${rid}
        LIMIT 1
      `;
      if (rows.length === 0) {
        sendJson(res, 404, { error: 'Menu item not found.' });
        return;
      }
      const portions = (rows[0].portions as { label: string; price: number }[]).map((p, idx) =>
        idx === portionIndex ? { ...p, price: newPrice } : p
      );
      await sql`
        UPDATE menu_items SET portions = ${JSON.stringify(portions)}::jsonb, updated_at = NOW()
        WHERE id = ${itemId} AND restaurant_id = ${rid}
      `;
      const targetPortion = portions[portionIndex];
      const log = targetPortion
        ? await addLog(sql, rid, 'PRICE_UPDATE', `${rows[0].code} ${rows[0].name} (${targetPortion.label}) set to ₹${newPrice}`)
        : null;
      sendJson(res, 200, { portions, log });
      return;
    }

    if (action === 'toggleStock') {
      const itemId = String(body.itemId || '');
      const updated = await sql`
        UPDATE menu_items SET available = NOT available, updated_at = NOW()
        WHERE id = ${itemId} AND restaurant_id = ${rid}
        RETURNING id, code, name, available
      `;
      if (updated.length === 0) {
        sendJson(res, 404, { error: 'Menu item not found.' });
        return;
      }
      const row = updated[0];
      const log = await addLog(sql, rid, 'STOCK_TOGGLE', `${row.code} ${row.name} marked ${row.available ? 'Available' : 'Sold Out'}`);
      sendJson(res, 200, { available: row.available, log });
      return;
    }

    if (action === 'updateImage') {
      const itemId = String(body.itemId || '');
      const imageUrl = String(body.imageUrl || '').trim();
      if (!isSafeImageUrl(imageUrl)) {
        sendJson(res, 400, { error: 'Invalid image URL.' });
        return;
      }
      const updated = await sql`
        UPDATE menu_items SET image_url = ${imageUrl}, updated_at = NOW()
        WHERE id = ${itemId} AND restaurant_id = ${rid}
        RETURNING id, code
      `;
      if (updated.length === 0) {
        sendJson(res, 404, { error: 'Menu item not found.' });
        return;
      }
      const log = await addLog(sql, rid, 'SETTINGS_UPDATE', `Updated photo for ${updated[0].code}`);
      sendJson(res, 200, { ok: true, log });
      return;
    }

    if (action === 'deleteItem') {
      const itemId = String(body.itemId || '');
      const deleted = await sql`
        DELETE FROM menu_items WHERE id = ${itemId} AND restaurant_id = ${rid}
        RETURNING code, name
      `;
      if (deleted.length === 0) {
        sendJson(res, 404, { error: 'Menu item not found.' });
        return;
      }
      const log = await addLog(sql, rid, 'STOCK_TOGGLE', `Deleted ${deleted[0].code} ${deleted[0].name}`);
      sendJson(res, 200, { ok: true, log });
      return;
    }

    if (action === 'awardStamp') {
      const customerId = String(body.customerId || '').trim().toUpperCase();
      const restRows = await sql`SELECT hub_config FROM restaurants WHERE id = ${rid} LIMIT 1`;
      const goal = Number((restRows[0]?.hub_config as Record<string, unknown>)?.loyaltyGoal || 6);

      const updated = await sql`
        UPDATE loyalty_profiles
        SET stamps = LEAST(stamps + 1, ${goal}), updated_at = NOW()
        WHERE restaurant_id = ${rid} AND UPPER(customer_id) = ${customerId}
        RETURNING customer_id, name, email, stamps, redeemed_count, updated_at
      `;
      if (updated.length === 0) {
        sendJson(res, 404, { error: 'Customer ID not found.' });
        return;
      }
      const p = updated[0];
      const log = await addLog(sql, rid, 'LOYALTY_STAMP', `Awarded +1 stamp to ${p.name} (${p.stamps}/${goal})`);
      sendJson(res, 200, {
        profile: {
          customerId: p.customer_id,
          name: p.name,
          email: p.email,
          passcode: '',
          stamps: p.stamps,
          redeemedCount: p.redeemed_count,
          updatedAt: String(p.updated_at),
        },
        log,
      });
      return;
    }

    if (action === 'redeemReward') {
      const customerId = String(body.customerId || '').trim().toUpperCase();
      const restRows = await sql`SELECT hub_config FROM restaurants WHERE id = ${rid} LIMIT 1`;
      const goal = Number((restRows[0]?.hub_config as Record<string, unknown>)?.loyaltyGoal || 6);

      // Atomic SQL guard prevents concurrent double-redemption
      const updated = await sql`
        UPDATE loyalty_profiles
        SET stamps = 0, redeemed_count = redeemed_count + 1, updated_at = NOW()
        WHERE restaurant_id = ${rid} AND UPPER(customer_id) = ${customerId} AND stamps >= ${goal}
        RETURNING customer_id, name, email, stamps, redeemed_count, updated_at
      `;
      if (updated.length === 0) {
        sendJson(res, 409, { error: 'Reward not eligible or already redeemed.' });
        return;
      }
      const p = updated[0];
      const log = await addLog(sql, rid, 'LOYALTY_STAMP', `Redeemed reward for ${p.name}`);
      sendJson(res, 200, {
        profile: {
          customerId: p.customer_id,
          name: p.name,
          email: p.email,
          passcode: '',
          stamps: p.stamps,
          redeemedCount: p.redeemed_count,
          updatedAt: String(p.updated_at),
        },
        log,
      });
      return;
    }

    if (action === 'toggleFeedback') {
      const feedbackId = String(body.feedbackId || '');
      const updated = await sql`
        UPDATE feedback_entries SET resolved = NOT resolved
        WHERE id = ${feedbackId} AND restaurant_id = ${rid}
        RETURNING id, resolved
      `;
      if (updated.length === 0) {
        sendJson(res, 404, { error: 'Feedback entry not found.' });
        return;
      }
      sendJson(res, 200, { resolved: updated[0].resolved });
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
