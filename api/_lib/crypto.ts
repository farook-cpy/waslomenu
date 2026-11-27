import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

function getSessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) return explicit;
  const fallbackSeed = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || '';
  if (!fallbackSeed) {
    throw new Error('SESSION_SECRET is not configured on the server.');
  }
  return crypto.createHmac('sha256', 'waslo-session-derive').update(fallbackSeed).digest('hex');
}

export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function isHashedSecret(stored: string): boolean {
  return stored.startsWith('scrypt$') && stored.split('$').length === 3;
}

export function verifySecret(plain: string, stored: string): boolean {
  if (!plain || !stored) return false;
  if (isHashedSecret(stored)) {
    const [, salt, hexHash] = stored.split('$');
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(hexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  // Legacy plaintext compatibility: constant-time compare (caller upgrades to scrypt on match)
  const a = Buffer.from(plain, 'utf8');
  const b = Buffer.from(stored, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function randomLoyaltyId(): string {
  return `WSL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export interface SessionPayload {
  role: 'owner' | 'admin' | 'customer';
  restaurantId?: string;
  customerId?: string;
  impersonating?: boolean;
  exp: number;
}

export function signSession(payload: Omit<SessionPayload, 'exp'>, ttlSeconds = 60 * 60 * 24 * 7): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie || '';
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function getSessionFromReq(req: IncomingMessage, cookieName: string, expectedRole?: SessionPayload['role']): SessionPayload | null {
  const cookies = parseCookies(req);
  const payload = verifySessionToken(cookies[cookieName]);
  if (!payload) return null;
  if (expectedRole && payload.role !== expectedRole) return null;
  return payload;
}

export function setSessionCookie(
  req: IncomingMessage,
  res: ServerResponse,
  cookieName: string,
  token: string,
  maxAgeSeconds = 60 * 60 * 24 * 7
): void {
  const proto = req.headers['x-forwarded-proto'];
  const isHttps = proto === 'https' || process.env.NODE_ENV === 'production';
  const parts = [
    `${cookieName}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  const existing = res.getHeader('Set-Cookie');
  const next = Array.isArray(existing)
    ? [...existing, parts.join('; ')]
    : existing
      ? [String(existing), parts.join('; ')]
      : [parts.join('; ')];
  res.setHeader('Set-Cookie', next);
}

export function clearSessionCookie(req: IncomingMessage, res: ServerResponse, cookieName: string): void {
  setSessionCookie(req, res, cookieName, '', 0);
}
