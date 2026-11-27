// Server-backed API bridge; direct browser-to-Postgres connections are disabled for security.
export function isNeonConfigured(): boolean {
  return true;
}
