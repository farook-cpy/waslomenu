import type { IncomingMessage } from 'node:http';

const buckets = new Map<string, number[]>();

export function getClientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function checkRateLimit(key: string, maxHits: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = buckets.get(key) || [];
  const active = prev.filter((ts) => now - ts < windowMs);
  if (active.length >= maxHits) {
    buckets.set(key, active);
    return false;
  }
  active.push(now);
  buckets.set(key, active);
  return true;
}
