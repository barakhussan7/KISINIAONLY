-- Msosi Chap Supabase Storage Buckets & RLS Access Policies
-- Run this SQL in your Supabase Dashboard -> SQL Editor if creating buckets manually.
-- Note: The server startup module also auto-creates buckets when SUPABASE_SERVICE_ROLE_KEY is set.

-- 1. Create required storage buckets with strict MIME and file size limits
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('restaurant-logos', 'restaurant-logos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('restaurant-covers', 'restaurant-covers', true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('food-images', 'food-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('promotion-images', 'promotion-images', true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('customer-avatars', 'customer-avatars', false, 3145728, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('platform-assets', 'platform-assets', true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('gallery-images', 'gallery-images', true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Public read access ONLY for intentionally public storefront/catalog buckets
CREATE POLICY "Public read for storefront and catalog images"
ON storage.objects FOR SELECT
USING (
  bucket_id IN ('restaurant-logos', 'restaurant-covers', 'food-images', 'promotion-images', 'platform-assets', 'gallery-images')
);

-- 3. Restrict direct browser mutations; all writes/deletes & private avatar reads go via authenticated server API
-- using SUPABASE_SERVICE_ROLE_KEY after verifying Firebase Auth + Firestore ownership/role.
CREATE POLICY "Deny direct anonymous writes"
ON storage.objects FOR INSERT
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Deny direct anonymous updates"
ON storage.objects FOR UPDATE
USING (auth.role() = 'service_role');

CREATE POLICY "Deny direct anonymous deletes"
ON storage.objects FOR DELETE
USING (auth.role() = 'service_role');
