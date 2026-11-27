-- Waslo v2 — Neon PostgreSQL Schema & Row-Level Security
-- Run this in your Neon SQL Editor to enable cloud sync and tenant isolation.

CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active',
  owner_name TEXT NOT NULL,
  owner_username TEXT UNIQUE NOT NULL,
  owner_password TEXT NOT NULL,
  hub_config JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  regional_name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  is_veg BOOLEAN NOT NULL DEFAULT TRUE,
  is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  image_url TEXT,
  portions JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loyalty_profiles (
  customer_id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  passcode TEXT NOT NULL,
  stamps INTEGER NOT NULL DEFAULT 1,
  redeemed_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (restaurant_id, email)
);

CREATE TABLE IF NOT EXISTS feedback_entries (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  customer_name TEXT,
  rating INTEGER NOT NULL,
  message TEXT NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row-Level Security (enforced for non-owner app roles when app.restaurant_id is set)
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_restaurants ON restaurants;
CREATE POLICY tenant_isolation_restaurants ON restaurants
  USING (
    current_setting('app.role', true) = 'admin'
    OR id = current_setting('app.restaurant_id', true)
  );

DROP POLICY IF EXISTS tenant_isolation_menu_items ON menu_items;
CREATE POLICY tenant_isolation_menu_items ON menu_items
  USING (
    current_setting('app.role', true) IN ('admin', 'public')
    OR restaurant_id = current_setting('app.restaurant_id', true)
  );

DROP POLICY IF EXISTS tenant_isolation_loyalty ON loyalty_profiles;
CREATE POLICY tenant_isolation_loyalty ON loyalty_profiles
  USING (
    current_setting('app.role', true) = 'admin'
    OR restaurant_id = current_setting('app.restaurant_id', true)
  );

DROP POLICY IF EXISTS tenant_isolation_feedback ON feedback_entries;
CREATE POLICY tenant_isolation_feedback ON feedback_entries
  USING (
    current_setting('app.role', true) = 'admin'
    OR restaurant_id = current_setting('app.restaurant_id', true)
  );

DROP POLICY IF EXISTS tenant_isolation_logs ON activity_logs;
CREATE POLICY tenant_isolation_logs ON activity_logs
  USING (
    current_setting('app.role', true) = 'admin'
    OR restaurant_id = current_setting('app.restaurant_id', true)
  );
