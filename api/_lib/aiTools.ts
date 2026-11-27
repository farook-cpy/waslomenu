import { hashSecret } from './crypto.js';
import type { getDb } from './db.js';
import { isSafeHttpUrl } from './validate.js';

type SqlClient = ReturnType<typeof getDb>;

export interface AiAuthContext {
  role: 'owner' | 'admin';
  restaurantId?: string;
}

const VALID_CATEGORIES = ['Dosas & Tiffins', 'Starters', 'Mains & Mandi', 'Drinks'] as const;
type Category = (typeof VALID_CATEGORIES)[number];

function normalizeCategory(raw: unknown): Category {
  const s = String(raw || '').trim().toLowerCase();
  if (s.includes('dosa') || s.includes('tiffin') || s.includes('idli') || s.includes('breakfast')) return 'Dosas & Tiffins';
  if (s.includes('starter') || s.includes('snack') || s.includes('fry') || s.includes('alfaham') || s.includes('kebab')) return 'Starters';
  if (s.includes('drink') || s.includes('juice') || s.includes('tea') || s.includes('coffee') || s.includes('kaapi') || s.includes('shake') || s.includes('beverage')) return 'Drinks';
  return 'Mains & Mandi';
}

function defaultCodePrefix(cat: Category): string {
  if (cat === 'Dosas & Tiffins') return 'D';
  if (cat === 'Starters') return 'S';
  if (cat === 'Drinks') return 'B';
  return 'M';
}

export const OWNER_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_dashboard_snapshot',
      description: 'Read current restaurant settings, menu items, loyalty profiles, and feedback entries for the active restaurant.',
      parameters: {
        type: 'object',
        properties: {
          restaurantId: { type: 'string', description: 'Admin only: optional target restaurant ID or slug.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'bulk_add_menu_items',
      description: 'Batch-add one or many dishes/products to the menu in one fast operation. Always use this when the user pastes a menu or product list.',
      parameters: {
        type: 'object',
        properties: {
          restaurantId: { type: 'string', description: 'Admin only: optional target restaurant ID or slug.' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                code: { type: 'string', description: 'Short dish code like D101, S102, M105, B101.' },
                name: { type: 'string' },
                regionalName: { type: 'string', description: 'Optional regional/Malayalam name.' },
                description: { type: 'string' },
                category: { type: 'string', enum: ['Dosas & Tiffins', 'Starters', 'Mains & Mandi', 'Drinks'] },
                isVeg: { type: 'boolean' },
                isBestseller: { type: 'boolean' },
                available: { type: 'boolean' },
                portions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      price: { type: 'number' },
                    },
                    required: ['label', 'price'],
                  },
                },
              },
              required: ['name', 'portions'],
            },
          },
        },
        required: ['items'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_dish_prices',
      description: 'Update portion prices for one or more existing dishes matched by code or name.',
      parameters: {
        type: 'object',
        properties: {
          restaurantId: { type: 'string', description: 'Admin only: optional target restaurant ID or slug.' },
          updates: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                match: { type: 'string', description: 'Dish code (e.g. D101) or dish name.' },
                portionLabel: { type: 'string', description: 'Optional portion label; updates all/first if omitted.' },
                newPrice: { type: 'number' },
              },
              required: ['match', 'newPrice'],
            },
          },
        },
        required: ['updates'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_dishes_availability',
      description: 'Mark one or more dishes as Available (true) or Sold Out (false).',
      parameters: {
        type: 'object',
        properties: {
          restaurantId: { type: 'string', description: 'Admin only: optional target restaurant ID or slug.' },
          matches: { type: 'array', items: { type: 'string' }, description: 'Dish codes, names, or "ALL".' },
          available: { type: 'boolean' },
        },
        required: ['matches', 'available'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_menu_items',
      description: 'Delete one or more dishes by code or name.',
      parameters: {
        type: 'object',
        properties: {
          restaurantId: { type: 'string', description: 'Admin only: optional target restaurant ID or slug.' },
          matches: { type: 'array', items: { type: 'string' } },
        },
        required: ['matches'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_hub_settings',
      description: 'Update restaurant hub settings: open/closed status, Wi-Fi, tagline, city, QR style, theme, loyalty goal/reward, Google review URL, or enabled actions.',
      parameters: {
        type: 'object',
        properties: {
          restaurantId: { type: 'string', description: 'Admin only: optional target restaurant ID or slug.' },
          restaurantName: { type: 'string' },
          tagline: { type: 'string' },
          city: { type: 'string' },
          isOpen: { type: 'boolean' },
          wifiSsid: { type: 'string' },
          wifiPassword: { type: 'string' },
          googleReviewUrl: { type: 'string' },
          loyaltyGoal: { type: 'number' },
          loyaltyRewardText: { type: 'string' },
          qrStyle: { type: 'string', enum: ['classic', 'rounded', 'dots', 'fluid'] },
          theme: { type: 'string', enum: ['light', 'dark'] },
          brandColor: { type: 'string' },
          enabledActions: {
            type: 'object',
            properties: {
              loyalty: { type: 'boolean' },
              menu: { type: 'boolean' },
              wifi: { type: 'boolean' },
              review: { type: 'boolean' },
              feedback: { type: 'boolean' },
              games: { type: 'boolean' },
            },
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'manage_loyalty',
      description: 'Award a stamp or redeem a reward for a customer loyalty ID (e.g. WSL-1042).',
      parameters: {
        type: 'object',
        properties: {
          restaurantId: { type: 'string', description: 'Admin only: optional target restaurant ID or slug.' },
          customerId: { type: 'string' },
          action: { type: 'string', enum: ['award_stamp', 'redeem_reward'] },
        },
        required: ['customerId', 'action'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'resolve_feedback',
      description: 'Mark a specific feedback ID or all open feedback entries as resolved.',
      parameters: {
        type: 'object',
        properties: {
          restaurantId: { type: 'string', description: 'Admin only: optional target restaurant ID or slug.' },
          feedbackId: { type: 'string', description: 'Feedback ID or "ALL".' },
          resolved: { type: 'boolean' },
        },
        required: ['feedbackId'],
      },
    },
  },
];

export const ADMIN_ONLY_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'list_restaurants',
      description: 'Super Admin: list all restaurant outlets with status, slug, owner name, and dish counts.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_restaurant',
      description: 'Super Admin: create a new restaurant outlet with owner login credentials.',
      parameters: {
        type: 'object',
        properties: {
          restaurantName: { type: 'string' },
          slug: { type: 'string' },
          city: { type: 'string' },
          tagline: { type: 'string' },
          ownerName: { type: 'string' },
          ownerUsername: { type: 'string' },
          ownerPassword: { type: 'string' },
          wifiSsid: { type: 'string' },
          wifiPassword: { type: 'string' },
        },
        required: ['restaurantName', 'ownerName', 'ownerUsername', 'ownerPassword'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'toggle_restaurant_status',
      description: 'Super Admin: activate or suspend a restaurant outlet by ID or slug.',
      parameters: {
        type: 'object',
        properties: {
          target: { type: 'string', description: 'Restaurant ID or slug or name.' },
          status: { type: 'string', enum: ['active', 'suspended'] },
        },
        required: ['target', 'status'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_restaurant',
      description: 'Super Admin: permanently delete a restaurant outlet by ID or slug (cannot delete the last outlet).',
      parameters: {
        type: 'object',
        properties: {
          target: { type: 'string', description: 'Restaurant ID or slug.' },
        },
        required: ['target'],
      },
    },
  },
];

export function getToolsForRole(role: 'owner' | 'admin') {
  return role === 'admin' ? [...ADMIN_ONLY_TOOLS, ...OWNER_TOOLS] : OWNER_TOOLS;
}

async function resolveTargetRestaurantId(
  sql: SqlClient,
  auth: AiAuthContext,
  requestedTarget?: unknown
): Promise<string | null> {
  if (auth.role === 'owner') {
    return auth.restaurantId || null;
  }
  const target = String(requestedTarget || '').trim();
  if (!target) {
    if (auth.restaurantId) return auth.restaurantId;
    const first = await sql`SELECT id FROM restaurants ORDER BY created_at DESC LIMIT 1`;
    return first.length > 0 ? String(first[0].id) : null;
  }
  const rows = await sql`
    SELECT id FROM restaurants
    WHERE id = ${target}
       OR LOWER(hub_config->>'slug') = ${target.toLowerCase()}
       OR LOWER(hub_config->>'restaurantName') LIKE ${`%${target.toLowerCase()}%`}
    LIMIT 1
  `;
  return rows.length > 0 ? String(rows[0].id) : null;
}

async function logActivity(sql: SqlClient, rid: string, action: string, summary: string) {
  const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await sql`
    INSERT INTO activity_logs (id, restaurant_id, action, summary)
    VALUES (${id}, ${rid}, ${action}, ${summary.slice(0, 240)})
  `;
}

export async function executeAiTool(
  sql: SqlClient,
  auth: AiAuthContext,
  name: string,
  args: Record<string, unknown>
): Promise<{ result: unknown; mutated: boolean }> {
  // Enforce RBAC on admin-only tools
  const isAdminTool = ADMIN_ONLY_TOOLS.some((t) => t.function.name === name);
  if (isAdminTool && auth.role !== 'admin') {
    return { result: { error: 'Permission denied: Super Admin role required.' }, mutated: false };
  }

  if (name === 'list_restaurants') {
    const rows = await sql`
      SELECT r.id, r.status, r.owner_name, r.owner_username, r.hub_config,
             (SELECT count(*)::int FROM menu_items m WHERE m.restaurant_id = r.id) AS dish_count,
             (SELECT count(*)::int FROM loyalty_profiles l WHERE l.restaurant_id = r.id) AS loyalty_count
      FROM restaurants r
      ORDER BY r.created_at DESC
    `;
    return {
      mutated: false,
      result: rows.map((r) => ({
        id: r.id,
        status: r.status,
        restaurantName: (r.hub_config as Record<string, unknown>)?.restaurantName,
        slug: (r.hub_config as Record<string, unknown>)?.slug,
        city: (r.hub_config as Record<string, unknown>)?.city,
        ownerName: r.owner_name,
        ownerUsername: r.owner_username,
        dishCount: r.dish_count,
        loyaltyCount: r.loyalty_count,
      })),
    };
  }

  if (name === 'create_restaurant') {
    const restaurantName = String(args.restaurantName || '').trim().slice(0, 120);
    const ownerName = String(args.ownerName || 'Owner').trim().slice(0, 80);
    const ownerUsername = String(args.ownerUsername || '').trim().slice(0, 60);
    const ownerPassword = String(args.ownerPassword || '');
    if (!restaurantName || !ownerUsername || ownerPassword.length < 4) {
      return { result: { error: 'restaurantName, ownerUsername, and ownerPassword (4+ chars) are required.' }, mutated: false };
    }
    const id = `rest-${Date.now()}`;
    const slug = (String(args.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || restaurantName.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/^-|-$/g, '');
    const initials = restaurantName.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'WS';
    const hubConfig = {
      restaurantName,
      slug,
      tagline: String(args.tagline || '').trim(),
      city: String(args.city || 'Kerala, India').trim(),
      isOpen: true,
      coverImageUrl: '',
      logoInitials: initials,
      brandColor: '#B8FF00',
      wifiSsid: String(args.wifiSsid || '').trim(),
      wifiPassword: String(args.wifiPassword || '').trim(),
      googleReviewUrl: '',
      loyaltyGoal: 6,
      loyaltyRewardText: 'Free Signature Item',
      qrStyle: 'fluid',
      onboardingCompleted: true,
      enabledActions: { loyalty: true, menu: true, wifi: true, review: true, feedback: true, games: true },
      theme: 'light',
    };
    await sql`
      INSERT INTO restaurants (id, status, owner_name, owner_username, owner_password, hub_config)
      VALUES (${id}, 'active', ${ownerName}, ${ownerUsername}, ${hashSecret(ownerPassword)}, ${JSON.stringify(hubConfig)}::jsonb)
    `;
    return { mutated: true, result: { created: true, id, restaurantName, slug, ownerUsername } };
  }

  if (name === 'toggle_restaurant_status') {
    const rid = await resolveTargetRestaurantId(sql, auth, args.target);
    if (!rid) return { result: { error: 'Restaurant not found.' }, mutated: false };
    const status = args.status === 'suspended' ? 'suspended' : 'active';
    await sql`UPDATE restaurants SET status = ${status} WHERE id = ${rid}`;
    return { mutated: true, result: { id: rid, status } };
  }

  if (name === 'delete_restaurant') {
    const rid = await resolveTargetRestaurantId(sql, auth, args.target);
    if (!rid) return { result: { error: 'Restaurant not found.' }, mutated: false };
    const cnt = await sql`SELECT count(*)::int AS n FROM restaurants`;
    if (Number(cnt[0].n) <= 1) {
      return { result: { error: 'Cannot delete the last remaining restaurant.' }, mutated: false };
    }
    await sql`DELETE FROM restaurants WHERE id = ${rid}`;
    return { mutated: true, result: { deleted: rid } };
  }

  // Tenant-scoped tools below
  const rid = await resolveTargetRestaurantId(sql, auth, args.restaurantId);
  if (!rid) {
    return { result: { error: 'Target restaurant not found or unauthorized.' }, mutated: false };
  }

  if (name === 'get_dashboard_snapshot') {
    const [restRows, menuRows, loyaltyRows, fbRows] = await Promise.all([
      sql`SELECT id, status, owner_name, hub_config FROM restaurants WHERE id = ${rid} LIMIT 1`,
      sql`SELECT id, code, name, regional_name, category, is_veg, is_bestseller, available, portions FROM menu_items WHERE restaurant_id = ${rid}`,
      sql`SELECT customer_id, name, stamps, redeemed_count FROM loyalty_profiles WHERE restaurant_id = ${rid} LIMIT 25`,
      sql`SELECT id, table_number, customer_name, rating, message, resolved FROM feedback_entries WHERE restaurant_id = ${rid} ORDER BY created_at DESC LIMIT 20`,
    ]);
    return {
      mutated: false,
      result: {
        restaurant: restRows[0] || null,
        menuItems: menuRows,
        loyaltyProfiles: loyaltyRows,
        feedbackEntries: fbRows,
      },
    };
  }

  if (name === 'bulk_add_menu_items') {
    const rawItems = Array.isArray(args.items) ? args.items.slice(0, 50) : [];
    if (rawItems.length === 0) {
      return { result: { error: 'No items provided.' }, mutated: false };
    }

    const existing = await sql`SELECT code FROM menu_items WHERE restaurant_id = ${rid}`;
    let seq = existing.length + 101;
    const added: { id: string; code: string; name: string; category: string }[] = [];

    await Promise.all(
      rawItems.map(async (raw, idx) => {
        const it = raw as Record<string, unknown>;
        const itemName = String(it.name || '').trim().slice(0, 120);
        if (!itemName) return;
        const cat = normalizeCategory(it.category);
        const code =
          String(it.code || '').trim().toUpperCase().slice(0, 8) ||
          `${defaultCodePrefix(cat)}${seq + idx}`;
        const regionalName = String(it.regionalName || itemName).trim().slice(0, 120);
        const description = String(it.description || '').trim().slice(0, 300);
        const isVeg = it.isVeg !== undefined ? Boolean(it.isVeg) : true;
        const isBestseller = Boolean(it.isBestseller);
        const available = it.available !== false;
        const rawPortions = Array.isArray(it.portions) ? it.portions : [];
        const portions = rawPortions
          .map((p) => ({
            label: String((p as Record<string, unknown>).label || 'Regular').trim().slice(0, 40),
            price: Math.max(1, Math.round(Number((p as Record<string, unknown>).price) || 100)),
          }))
          .filter((p) => p.label && p.price > 0);
        if (portions.length === 0) portions.push({ label: 'Regular', price: 100 });

        const id = `item-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
        await sql`
          INSERT INTO menu_items (id, restaurant_id, code, name, regional_name, description, category, is_veg, is_bestseller, available, image_url, portions)
          VALUES (${id}, ${rid}, ${code}, ${itemName}, ${regionalName}, ${description}, ${cat}, ${isVeg}, ${isBestseller}, ${available}, '', ${JSON.stringify(portions)}::jsonb)
        `;
        added.push({ id, code, name: itemName, category: cat });
      })
    );

    if (added.length > 0) {
      await logActivity(sql, rid, 'DISH_ADDED', `AI added ${added.length} menu item(s)`);
    }
    return { mutated: added.length > 0, result: { addedCount: added.length, added } };
  }

  if (name === 'update_dish_prices') {
    const updates = Array.isArray(args.updates) ? args.updates : [];
    const items = await sql`SELECT id, code, name, portions FROM menu_items WHERE restaurant_id = ${rid}`;
    const updatedNames: string[] = [];

    for (const u of updates) {
      const upd = u as Record<string, unknown>;
      const m = String(upd.match || '').trim().toLowerCase();
      const newPrice = Math.max(1, Math.round(Number(upd.newPrice) || 0));
      if (!m || newPrice <= 0) continue;

      const target = items.find(
        (it) =>
          String(it.code).toLowerCase() === m ||
          String(it.name).toLowerCase().includes(m)
      );
      if (!target) continue;

      const pLabel = String(upd.portionLabel || '').trim().toLowerCase();
      const portions = (target.portions as { label: string; price: number }[]).map((p, idx) =>
        !pLabel ? (idx === 0 ? { ...p, price: newPrice } : p) : p.label.toLowerCase().includes(pLabel) ? { ...p, price: newPrice } : p
      );
      await sql`
        UPDATE menu_items SET portions = ${JSON.stringify(portions)}::jsonb, updated_at = NOW()
        WHERE id = ${String(target.id)} AND restaurant_id = ${rid}
      `;
      updatedNames.push(`${target.code} ${target.name} → ₹${newPrice}`);
    }

    if (updatedNames.length > 0) {
      await logActivity(sql, rid, 'PRICE_UPDATE', `AI updated prices: ${updatedNames.join(', ')}`);
    }
    return { mutated: updatedNames.length > 0, result: { updated: updatedNames } };
  }

  if (name === 'set_dishes_availability') {
    const matches = Array.isArray(args.matches) ? args.matches.map((x) => String(x).trim().toLowerCase()) : [];
    const available = Boolean(args.available);
    const items = await sql`SELECT id, code, name, category FROM menu_items WHERE restaurant_id = ${rid}`;
    const affected: string[] = [];

    for (const it of items) {
      const hit =
        matches.includes('all') ||
        matches.some(
          (m) =>
            String(it.code).toLowerCase() === m ||
            String(it.name).toLowerCase().includes(m) ||
            String(it.category).toLowerCase().includes(m)
        );
      if (hit) {
        await sql`UPDATE menu_items SET available = ${available}, updated_at = NOW() WHERE id = ${String(it.id)} AND restaurant_id = ${rid}`;
        affected.push(`${it.code} ${it.name}`);
      }
    }

    if (affected.length > 0) {
      await logActivity(sql, rid, 'STOCK_TOGGLE', `AI marked ${affected.length} dish(es) ${available ? 'Available' : 'Sold Out'}`);
    }
    return { mutated: affected.length > 0, result: { available, affected } };
  }

  if (name === 'delete_menu_items') {
    const matches = Array.isArray(args.matches) ? args.matches.map((x) => String(x).trim().toLowerCase()) : [];
    const items = await sql`SELECT id, code, name FROM menu_items WHERE restaurant_id = ${rid}`;
    const removed: string[] = [];
    for (const it of items) {
      if (matches.some((m) => String(it.code).toLowerCase() === m || String(it.name).toLowerCase().includes(m))) {
        await sql`DELETE FROM menu_items WHERE id = ${String(it.id)} AND restaurant_id = ${rid}`;
        removed.push(`${it.code} ${it.name}`);
      }
    }
    if (removed.length > 0) {
      await logActivity(sql, rid, 'STOCK_TOGGLE', `AI removed ${removed.join(', ')}`);
    }
    return { mutated: removed.length > 0, result: { removed } };
  }

  if (name === 'update_hub_settings') {
    if (args.googleReviewUrl !== undefined && !isSafeHttpUrl(String(args.googleReviewUrl))) {
      return { result: { error: 'Invalid googleReviewUrl.' }, mutated: false };
    }
    const rows = await sql`SELECT hub_config FROM restaurants WHERE id = ${rid} LIMIT 1`;
    if (rows.length === 0) return { result: { error: 'Restaurant not found.' }, mutated: false };
    const cur = rows[0].hub_config as Record<string, unknown>;
    const allowedKeys = [
      'restaurantName', 'tagline', 'city', 'isOpen', 'wifiSsid', 'wifiPassword',
      'googleReviewUrl', 'loyaltyGoal', 'loyaltyRewardText', 'qrStyle', 'theme', 'brandColor',
    ];
    const next: Record<string, unknown> = { ...cur };
    for (const k of allowedKeys) {
      if (args[k] !== undefined) next[k] = args[k];
    }
    if (args.enabledActions && typeof args.enabledActions === 'object') {
      next.enabledActions = {
        ...(cur.enabledActions as Record<string, unknown>),
        ...(args.enabledActions as Record<string, unknown>),
      };
    }
    await sql`UPDATE restaurants SET hub_config = ${JSON.stringify(next)}::jsonb WHERE id = ${rid}`;
    await logActivity(sql, rid, 'SETTINGS_UPDATE', 'AI updated hub settings');
    return { mutated: true, result: { updated: true, hubConfig: next } };
  }

  if (name === 'manage_loyalty') {
    const customerId = String(args.customerId || '').trim().toUpperCase();
    const restRows = await sql`SELECT hub_config FROM restaurants WHERE id = ${rid} LIMIT 1`;
    const goal = Number((restRows[0]?.hub_config as Record<string, unknown>)?.loyaltyGoal || 6);

    if (args.action === 'award_stamp') {
      const updated = await sql`
        UPDATE loyalty_profiles
        SET stamps = LEAST(stamps + 1, ${goal}), updated_at = NOW()
        WHERE restaurant_id = ${rid} AND UPPER(customer_id) = ${customerId}
        RETURNING customer_id, name, stamps, redeemed_count
      `;
      if (updated.length === 0) return { result: { error: 'Customer ID not found.' }, mutated: false };
      await logActivity(sql, rid, 'LOYALTY_STAMP', `AI awarded +1 stamp to ${updated[0].name}`);
      return { mutated: true, result: updated[0] };
    }
    const updated = await sql`
      UPDATE loyalty_profiles
      SET stamps = 0, redeemed_count = redeemed_count + 1, updated_at = NOW()
      WHERE restaurant_id = ${rid} AND UPPER(customer_id) = ${customerId} AND stamps >= ${goal}
      RETURNING customer_id, name, stamps, redeemed_count
    `;
    if (updated.length === 0) return { result: { error: 'Customer not found or insufficient stamps.' }, mutated: false };
    await logActivity(sql, rid, 'LOYALTY_STAMP', `AI redeemed reward for ${updated[0].name}`);
    return { mutated: true, result: updated[0] };
  }

  if (name === 'resolve_feedback') {
    const fid = String(args.feedbackId || '').trim();
    const resolved = args.resolved !== false;
    if (fid.toUpperCase() === 'ALL') {
      await sql`UPDATE feedback_entries SET resolved = ${resolved} WHERE restaurant_id = ${rid}`;
      return { mutated: true, result: { resolvedAll: true, resolved } };
    }
    const updated = await sql`
      UPDATE feedback_entries SET resolved = ${resolved}
      WHERE id = ${fid} AND restaurant_id = ${rid}
      RETURNING id, resolved
    `;
    return { mutated: updated.length > 0, result: updated[0] || { error: 'Feedback not found' } };
  }

  return { result: { error: `Unknown tool: ${name}` }, mutated: false };
}
