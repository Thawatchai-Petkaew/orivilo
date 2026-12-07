-- ORV-339: the private bucket of logo drafts. Only where Supabase's storage schema exists: CI and
-- local test databases have none, and skip it. Safe to run twice (K-0455).
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('logo-drafts', 'logo-drafts', false, 4194304, ARRAY['image/png', 'image/jpeg', 'image/webp'])
    ON CONFLICT (id) DO UPDATE
      SET public = false, file_size_limit = 4194304,
          allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];
  END IF;
END
$$;
