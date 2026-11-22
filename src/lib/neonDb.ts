import { neon } from '@neondatabase/serverless';
import {
  FeedbackEntry,
  HubConfig,
  LoyaltyProfile,
  MenuItem,
  RestaurantTenant,
} from '../types/waslo';

const DATABASE_URL = import.meta.env.VITE_NEON_DATABASE_URL as string | undefined;

function getSql() {
  if (!DATABASE_URL || !DATABASE_URL.trim()) return null;
  return neon(DATABASE_URL.trim());
}

export function isNeonConfigured(): boolean {
  return Boolean(DATABASE_URL && DATABASE_URL.trim());
}

export async function syncRestaurantToNeon(tenant: RestaurantTenant): Promise<void> {
  const sql = getSql();
  if (!sql) return;
  try {
    await sql`
      INSERT INTO restaurants (id, status, owner_name, owner_username, owner_password, hub_config)
      VALUES (${tenant.id}, ${tenant.status}, ${tenant.ownerName}, ${tenant.ownerUsername}, ${tenant.ownerPassword}, ${JSON.stringify(tenant.hubConfig)}::jsonb)
      ON CONFLICT (id) DO UPDATE SET
        status = EXCLUDED.status,
        owner_name = EXCLUDED.owner_name,
        owner_username = EXCLUDED.owner_username,
        owner_password = EXCLUDED.owner_password,
        hub_config = EXCLUDED.hub_config
    `;
  } catch (err) {
    console.error('Neon syncRestaurantToNeon error:', err);
  }
}

export async function syncMenuItemToNeon(
  restaurantId: string,
  item: MenuItem
): Promise<void> {
  const sql = getSql();
  if (!sql) return;
  try {
    await sql`
      INSERT INTO menu_items (id, restaurant_id, code, name, regional_name, description, category, is_veg, is_bestseller, available, image_url, portions)
      VALUES (${item.id}, ${restaurantId}, ${item.code}, ${item.name}, ${item.regionalName}, ${item.description ?? ''}, ${item.category}, ${item.isVeg}, ${Boolean(item.isBestseller)}, ${item.available}, ${item.imageUrl}, ${JSON.stringify(item.portions)}::jsonb)
      ON CONFLICT (id) DO UPDATE SET
        available = EXCLUDED.available,
        portions = EXCLUDED.portions,
        name = EXCLUDED.name,
        regional_name = EXCLUDED.regional_name,
        image_url = EXCLUDED.image_url,
        updated_at = NOW()
    `;
  } catch (err) {
    console.error('Neon syncMenuItemToNeon error:', err);
  }
}

export async function deleteMenuItemFromNeon(itemId: string): Promise<void> {
  const sql = getSql();
  if (!sql) return;
  try {
    await sql`DELETE FROM menu_items WHERE id = ${itemId}`;
  } catch (err) {
    console.error('Neon deleteMenuItemFromNeon error:', err);
  }
}

export async function deleteRestaurantFromNeon(restaurantId: string): Promise<void> {
  const sql = getSql();
  if (!sql) return;
  try {
    await sql`DELETE FROM restaurants WHERE id = ${restaurantId}`;
  } catch (err) {
    console.error('Neon deleteRestaurantFromNeon error:', err);
  }
}

export async function syncLoyaltyToNeon(
  restaurantId: string,
  profile: LoyaltyProfile
): Promise<void> {
  const sql = getSql();
  if (!sql) return;
  try {
    await sql`
      INSERT INTO loyalty_profiles (customer_id, restaurant_id, name, email, passcode, stamps, redeemed_count)
      VALUES (${profile.customerId}, ${restaurantId}, ${profile.name}, ${profile.email}, ${profile.passcode}, ${profile.stamps}, ${profile.redeemedCount})
      ON CONFLICT (customer_id) DO UPDATE SET
        stamps = EXCLUDED.stamps,
        redeemed_count = EXCLUDED.redeemed_count,
        updated_at = NOW()
    `;
  } catch (err) {
    console.error('Neon syncLoyaltyToNeon error:', err);
  }
}

export async function syncFeedbackToNeon(
  restaurantId: string,
  entry: FeedbackEntry
): Promise<void> {
  const sql = getSql();
  if (!sql) return;
  try {
    await sql`
      INSERT INTO feedback_entries (id, restaurant_id, table_number, customer_name, rating, message, resolved)
      VALUES (${entry.id}, ${restaurantId}, ${entry.tableNumber}, ${entry.customerName ?? null}, ${entry.rating}, ${entry.message}, ${entry.resolved})
      ON CONFLICT (id) DO UPDATE SET
        resolved = EXCLUDED.resolved
    `;
  } catch (err) {
    console.error('Neon syncFeedbackToNeon error:', err);
  }
}

/**
 * Hydrates all restaurants, menu items, loyalty profiles, and feedback from Neon PostgreSQL.
 * Preserves and pushes any local restaurants not yet in Neon.
 */
export async function hydrateFromNeon(
  localRestaurants: RestaurantTenant[]
): Promise<RestaurantTenant[] | null> {
  const sql = getSql();
  if (!sql) return null;

  try {
    const restRows = (await sql`
      SELECT id, status, owner_name, owner_username, owner_password, hub_config, created_at
      FROM restaurants
      ORDER BY created_at DESC
    `) as {
      id: string;
      status: 'active' | 'suspended';
      owner_name: string;
      owner_username: string;
      owner_password: string;
      hub_config: HubConfig;
      created_at: string;
    }[];

    if (restRows.length === 0) {
      for (const tenant of localRestaurants) {
        await syncRestaurantToNeon(tenant);
        for (const item of tenant.menuItems) {
          await syncMenuItemToNeon(tenant.id, item);
        }
        for (const lp of tenant.loyaltyProfiles) {
          await syncLoyaltyToNeon(tenant.id, lp);
        }
        for (const fb of tenant.feedbackEntries) {
          await syncFeedbackToNeon(tenant.id, fb);
        }
      }
      return localRestaurants;
    }

    const menuRows = (await sql`
      SELECT id, restaurant_id, code, name, regional_name, description, category, is_veg, is_bestseller, available, image_url, portions
      FROM menu_items
    `) as {
      id: string;
      restaurant_id: string;
      code: string;
      name: string;
      regional_name: string;
      description: string | null;
      category: MenuItem['category'];
      is_veg: boolean;
      is_bestseller: boolean;
      available: boolean;
      image_url: string | null;
      portions: MenuItem['portions'];
    }[];

    const loyaltyRows = (await sql`
      SELECT customer_id, restaurant_id, name, email, passcode, stamps, redeemed_count, updated_at
      FROM loyalty_profiles
    `) as {
      customer_id: string;
      restaurant_id: string;
      name: string;
      email: string;
      passcode: string;
      stamps: number;
      redeemed_count: number;
      updated_at: string;
    }[];

    const feedbackRows = (await sql`
      SELECT id, restaurant_id, table_number, customer_name, rating, message, resolved, created_at
      FROM feedback_entries
      ORDER BY created_at DESC
    `) as {
      id: string;
      restaurant_id: string;
      table_number: string;
      customer_name: string | null;
      rating: number;
      message: string;
      resolved: boolean;
      created_at: string;
    }[];

    const remoteIds = new Set(restRows.map((r) => r.id));
    const localOnly = localRestaurants.filter((lr) => !remoteIds.has(lr.id));
    for (const lr of localOnly) {
      await syncRestaurantToNeon(lr);
      for (const item of lr.menuItems) {
        await syncMenuItemToNeon(lr.id, item);
      }
    }

    const remoteMapped: RestaurantTenant[] = restRows.map((r) => ({
      id: r.id,
      status: r.status,
      ownerName: r.owner_name,
      ownerUsername: r.owner_username,
      ownerPassword: r.owner_password,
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
          passcode: l.passcode,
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

    return [...localOnly, ...remoteMapped];
  } catch (err) {
    console.error('Neon hydrateFromNeon error:', err);
    return null;
  }
}
