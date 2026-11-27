import { neon } from '@neondatabase/serverless';

export function getDb() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || '';
  if (!url.trim()) {
    throw new Error('DATABASE_URL is not configured on the server.');
  }
  return neon(url.trim());
}
