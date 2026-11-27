import { executeAiTool, type AiAuthContext } from './aiTools.js';
import type { getDb } from './db.js';

type SqlClient = ReturnType<typeof getDb>;

export interface FastResult {
  handled: boolean;
  reply?: string;
  mutated?: boolean;
  actionsExecuted?: { tool: string; summary: string }[];
}

function inferVeg(name: string): boolean {
  const s = name.toLowerCase();
  return !/\b(chicken|beef|mutton|fish|prawn|egg|alfaham|shawarma|biryani|mandi|kebab|meat)\b/.test(s);
}

function inferCategory(name: string): 'Dosas & Tiffins' | 'Starters' | 'Mains & Mandi' | 'Drinks' {
  const s = name.toLowerCase();
  if (/\b(dosa|idli|roast|appam|puttu|parotta|uttapam|tiffin|vada)\b/.test(s)) return 'Dosas & Tiffins';
  if (/\b(tea|coffee|kaapi|juice|shake|lassi|lime|soda|mojito|drink|payasam|chai|sulaimani)\b/.test(s)) return 'Drinks';
  if (/\b(fry|alfaham|tikka|kebab|starter|65|chilli|manchurian|roll|cutlet)\b/.test(s)) return 'Starters';
  return 'Mains & Mandi';
}

export async function tryFastExecute(
  sql: SqlClient,
  auth: AiAuthContext,
  rawText: string,
  activeRestaurantId?: string
): Promise<FastResult> {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const ridHint = auth.role === 'admin' ? activeRestaurantId : undefined;

  // 0. Greetings & acknowledgements (zero tools, zero LLM call)
  if (/^(hi|hello|hey|hlo|yo|hola|namaste|good\s+(morning|afternoon|evening)|sup)[!.?]*$/i.test(lower)) {
    return {
      handled: true,
      mutated: false,
      reply:
        auth.role === 'admin'
          ? 'Hi! Tell me which outlet to inspect, create, or update—or paste menu items.'
          : 'Hi! Paste a menu list to add items, or tell me what to update.',
      actionsExecuted: [],
    };
  }
  if (/^(thanks|thank\s*you|thx|ok|okay|cool|great|done|nice)[!.?]*$/i.test(lower)) {
    return {
      handled: true,
      mutated: false,
      reply: 'Anytime! Let me know if you want to make more changes.',
      actionsExecuted: [],
    };
  }

  // 1. Shop open / close
  if (/^(mark\s+)?(shop|outlet|restaurant)\s+(open|reopen)$/i.test(lower) || /^(open\s+(the\s+)?(shop|outlet|restaurant))$/i.test(lower)) {
    const r = await executeAiTool(sql, auth, 'update_hub_settings', { restaurantId: ridHint, isOpen: true });
    return { handled: true, mutated: r.mutated, reply: 'Outlet status set to Open Now.', actionsExecuted: [{ tool: 'update_hub_settings', summary: 'isOpen: true' }] };
  }
  if (/^(mark\s+)?(shop|outlet|restaurant)\s+(close|closed)$/i.test(lower) || /^(close\s+(the\s+)?(shop|outlet|restaurant))$/i.test(lower)) {
    const r = await executeAiTool(sql, auth, 'update_hub_settings', { restaurantId: ridHint, isOpen: false });
    return { handled: true, mutated: r.mutated, reply: 'Outlet status set to Closed.', actionsExecuted: [{ tool: 'update_hub_settings', summary: 'isOpen: false' }] };
  }

  // 2. Theme switch
  if (/^(switch|change|set|enable)?\s*(to\s*)?(dark|deep obsidian)\s*(theme|mode)?$/i.test(lower)) {
    const r = await executeAiTool(sql, auth, 'update_hub_settings', { restaurantId: ridHint, theme: 'dark' });
    return { handled: true, mutated: r.mutated, reply: 'Display theme switched to Dark (Deep Obsidian).', actionsExecuted: [{ tool: 'update_hub_settings', summary: 'theme: dark' }] };
  }
  if (/^(switch|change|set|enable)?\s*(to\s*)?(light|warm stone)\s*(theme|mode)?$/i.test(lower)) {
    const r = await executeAiTool(sql, auth, 'update_hub_settings', { restaurantId: ridHint, theme: 'light' });
    return { handled: true, mutated: r.mutated, reply: 'Display theme switched to Light (Warm Stone).', actionsExecuted: [{ tool: 'update_hub_settings', summary: 'theme: light' }] };
  }

  // 3. Wi-Fi password quick update
  const wifiPwMatch = text.match(/^(?:set|change|update)\s+wi-?fi\s+password\s+(?:to\s+)?(\S+)$/i);
  if (wifiPwMatch) {
    const pw = wifiPwMatch[1];
    const r = await executeAiTool(sql, auth, 'update_hub_settings', { restaurantId: ridHint, wifiPassword: pw });
    return { handled: true, mutated: r.mutated, reply: `Wi-Fi password updated to "${pw}".`, actionsExecuted: [{ tool: 'update_hub_settings', summary: 'wifiPassword updated' }] };
  }

  // 4. Stock toggle: "mark <target> sold out" / "mark <target> available"
  const stockMatch = text.match(/^(?:mark|set)\s+(.+?)\s+(?:as\s+)?(sold\s*out|unavailable|available|in\s*stock)$/i);
  if (stockMatch) {
    const targetRaw = stockMatch[1].replace(/^(all\s+)/i, (m) => (stockMatch[1].trim().toLowerCase() === 'all' ? m : '')).trim();
    const available = /^(available|in\s*stock)$/i.test(stockMatch[2]);
    const matches = targetRaw.toLowerCase() === 'all' || targetRaw.toLowerCase() === 'all dishes' ? ['all'] : targetRaw.split(/,| and /i).map((s) => s.trim()).filter(Boolean);
    const r = await executeAiTool(sql, auth, 'set_dishes_availability', { restaurantId: ridHint, matches, available });
    const resObj = r.result as { affected?: string[] };
    const count = resObj.affected?.length || 0;
    return {
      handled: true,
      mutated: r.mutated,
      reply: count > 0 ? `Updated ${count} item(s) to ${available ? 'Available' : 'Sold Out'}: ${resObj.affected?.join(', ')}.` : 'No matching dishes found.',
      actionsExecuted: [{ tool: 'set_dishes_availability', summary: `${count} updated` }],
    };
  }

  // 5. Price update: "set price <dish> to <num>" or "change price of <dish> to <num>"
  const priceMatch = text.match(/^(?:set|change|update)\s+(?:the\s+)?price\s+(?:of\s+)?(.+?)\s+(?:to\s+)?₹?(\d+(?:\.\d+)?)$/i);
  if (priceMatch) {
    const match = priceMatch[1].trim();
    const newPrice = Math.round(Number(priceMatch[2]));
    const r = await executeAiTool(sql, auth, 'update_dish_prices', {
      restaurantId: ridHint,
      updates: [{ match, newPrice }],
    });
    const updated = (r.result as { updated?: string[] }).updated || [];
    return {
      handled: true,
      mutated: r.mutated,
      reply: updated.length > 0 ? `Updated price: ${updated.join(', ')}.` : `No dish matching "${match}" found.`,
      actionsExecuted: [{ tool: 'update_dish_prices', summary: updated.join(', ') || 'none' }],
    };
  }

  // 6. Loyalty stamp / redeem
  const stampMatch = text.match(/^(?:award|add)\s+(?:\+?1\s+)?stamp\s+(?:to|for)\s+(WSL-[A-Z0-9-]+)$/i);
  if (stampMatch) {
    const r = await executeAiTool(sql, auth, 'manage_loyalty', { restaurantId: ridHint, customerId: stampMatch[1], action: 'award_stamp' });
    const resObj = r.result as { name?: string; stamps?: number; error?: string };
    return {
      handled: true,
      mutated: r.mutated,
      reply: resObj.error ? resObj.error : `Awarded +1 stamp to ${resObj.name} (${resObj.stamps} stamps).`,
      actionsExecuted: [{ tool: 'manage_loyalty', summary: stampMatch[1] }],
    };
  }

  // 7. Resolve all feedback
  if (/^resolve\s+all\s+(?:open\s+)?feedback$/i.test(lower)) {
    const r = await executeAiTool(sql, auth, 'resolve_feedback', { restaurantId: ridHint, feedbackId: 'ALL', resolved: true });
    return { handled: true, mutated: r.mutated, reply: 'All open feedback entries marked as resolved.', actionsExecuted: [{ tool: 'resolve_feedback', summary: 'ALL' }] };
  }

  // 8. Admin-only fast commands: list outlets, suspend/activate
  if (auth.role === 'admin') {
    if (/^(list|show)\s+(?:all\s+)?(outlets|restaurants)$/i.test(lower)) {
      const r = await executeAiTool(sql, auth, 'list_restaurants', {});
      const list = (r.result as { restaurantName: string; slug: string; status: string; dishCount: number }[]) || [];
      const lines = list.map((x) => `• ${x.restaurantName} (/${x.slug}) — ${x.status}, ${x.dishCount} dishes`);
      return { handled: true, mutated: false, reply: lines.join('\n') || 'No outlets found.', actionsExecuted: [{ tool: 'list_restaurants', summary: `${list.length} outlets` }] };
    }
    const statusMatch = text.match(/^(suspend|activate)\s+(.+)$/i);
    if (statusMatch) {
      const status = statusMatch[1].toLowerCase() === 'suspend' ? 'suspended' : 'active';
      const target = statusMatch[2].trim();
      const r = await executeAiTool(sql, auth, 'toggle_restaurant_status', { target, status });
      const resObj = r.result as { error?: string; id?: string };
      return {
        handled: true,
        mutated: r.mutated,
        reply: resObj.error || `Outlet "${target}" is now ${status}.`,
        actionsExecuted: [{ tool: 'toggle_restaurant_status', summary: `${target}: ${status}` }],
      };
    }
  }

  // 9. Fast deterministic bulk parser for clean line-by-line or CSV menus (e.g. "Masala Dosa - 90" or "Masala Dosa, 90")
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 2 && lines.length <= 50) {
    const parsedItems: { name: string; category: ReturnType<typeof inferCategory>; isVeg: boolean; portions: { label: string; price: number }[] }[] = [];
    let allClean = true;
    for (const line of lines) {
      if (/^(?:name|item|dish)\s*[,\-|]/i.test(line)) continue; // skip CSV header
      const m = line.match(/^([A-Za-z0-9 &/'()-]{2,70}?)\s*(?:-|–|:|,|\|)\s*₹?\s*(\d+(?:\.\d+)?)$/);
      if (!m) {
        allClean = false;
        break;
      }
      const name = m[1].trim();
      const price = Math.round(Number(m[2]));
      if (!name || price <= 0) {
        allClean = false;
        break;
      }
      parsedItems.push({
        name,
        category: inferCategory(name),
        isVeg: inferVeg(name),
        portions: [{ label: 'Regular', price }],
      });
    }
    if (allClean && parsedItems.length >= 2) {
      const r = await executeAiTool(sql, auth, 'bulk_add_menu_items', { restaurantId: ridHint, items: parsedItems });
      const addedCount = (r.result as { addedCount?: number }).addedCount || 0;
      return {
        handled: true,
        mutated: r.mutated,
        reply: `Added ${addedCount} menu items directly.`,
        actionsExecuted: [{ tool: 'bulk_add_menu_items', summary: `${addedCount} items` }],
      };
    }
  }

  return { handled: false };
}
