import type { IncomingMessage, ServerResponse } from 'node:http';
import { getDb } from './_lib/db.js';
import { checkRateLimit, getClientIp } from './_lib/rateLimit.js';
import { readJsonBody, sendJson } from './_lib/validate.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const sql = getDb();

    if (req.method === 'GET') {
      const slug = (url.searchParams.get('slug') || '').trim().toLowerCase();
      const restRows = slug
        ? await sql`
            SELECT id, status, hub_config, created_at
            FROM restaurants
            WHERE LOWER(hub_config->>'slug') = ${slug}
            LIMIT 1
          `
        : await sql`
            SELECT id, status, hub_config, created_at
            FROM restaurants
            WHERE status = 'active'
            ORDER BY created_at DESC
            LIMIT 1
          `;

      if (restRows.length === 0) {
        sendJson(res, 404, { error: 'Restaurant not found' });
        return;
      }

      const r = restRows[0] as {
        id: string;
        status: 'active' | 'suspended';
        hub_config: Record<string, unknown>;
        created_at: string;
      };

      const menuRows = await sql`
        SELECT id, code, name, regional_name, description, category, is_veg, is_bestseller, available, image_url, portions
        FROM menu_items
        WHERE restaurant_id = ${r.id}
      `;

      sendJson(res, 200, {
        restaurant: {
          id: r.id,
          status: r.status,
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
        },
      });
      return;
    }

    if (req.method === 'POST') {
      const action = url.searchParams.get('action') || '';
      if (action !== 'feedback') {
        sendJson(res, 400, { error: 'Unknown action' });
        return;
      }

      const ip = getClientIp(req);
      if (!checkRateLimit(`fb:${ip}`, 10, 10 * 60 * 1000)) {
        sendJson(res, 429, { error: 'Too many feedback submissions. Please wait a few minutes.' });
        return;
      }

      const body = await readJsonBody<{
        restaurantId?: string;
        tableNumber?: string;
        customerName?: string;
        rating?: number;
        message?: string;
      }>(req, 16_000);

      const restaurantId = String(body.restaurantId || '').trim();
      const tableNumber = String(body.tableNumber || '04').trim().slice(0, 10);
      const customerName = body.customerName ? String(body.customerName).trim().slice(0, 80) : null;
      const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating) || 4)));
      const message = String(body.message || '').trim().slice(0, 1000);

      if (!restaurantId || !message) {
        sendJson(res, 400, { error: 'Restaurant and feedback message are required.' });
        return;
      }

      const exists = await sql`SELECT id FROM restaurants WHERE id = ${restaurantId} AND status = 'active' LIMIT 1`;
      if (exists.length === 0) {
        sendJson(res, 404, { error: 'Restaurant not found.' });
        return;
      }

      const id = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await sql`
        INSERT INTO feedback_entries (id, restaurant_id, table_number, customer_name, rating, message, resolved)
        VALUES (${id}, ${restaurantId}, ${tableNumber}, ${customerName}, ${rating}, ${message}, FALSE)
      `;

      sendJson(res, 201, {
        feedback: {
          id,
          tableNumber,
          customerName: customerName ?? undefined,
          rating,
          message,
          resolved: false,
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    if ((err as Error).message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Payload too large' });
      return;
    }
    sendJson(res, 500, { error: 'Internal server error' });
  }
}
