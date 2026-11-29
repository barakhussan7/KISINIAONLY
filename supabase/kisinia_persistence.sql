-- Kisinia Restaurant Persistent Application Store & Staff Auth Tables
-- Run this SQL once in Supabase Dashboard -> SQL Editor.
-- Safe & non-destructive: uses IF NOT EXISTS and will not overwrite existing tables or records.

CREATE TABLE IF NOT EXISTS public.kisinia_store_items (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (collection, id)
);

CREATE INDEX IF NOT EXISTS idx_kisinia_store_items_collection
  ON public.kisinia_store_items (collection, deleted);

CREATE TABLE IF NOT EXISTS public.kisinia_staff_credentials (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  token_version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.kisinia_revoked_tokens (
  jti TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.kisinia_store_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kisinia_staff_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kisinia_revoked_tokens ENABLE ROW LEVEL SECURITY;

-- Restrict direct browser/anon access; all reads & writes to these backend tables
-- are mediated through the Kisinia server API using SUPABASE_SERVICE_ROLE_KEY.
DROP POLICY IF EXISTS "Service role full access on kisinia_store_items" ON public.kisinia_store_items;
CREATE POLICY "Service role full access on kisinia_store_items"
  ON public.kisinia_store_items
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role full access on kisinia_staff_credentials" ON public.kisinia_staff_credentials;
CREATE POLICY "Service role full access on kisinia_staff_credentials"
  ON public.kisinia_staff_credentials
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role full access on kisinia_revoked_tokens" ON public.kisinia_revoked_tokens;
CREATE POLICY "Service role full access on kisinia_revoked_tokens"
  ON public.kisinia_revoked_tokens
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
