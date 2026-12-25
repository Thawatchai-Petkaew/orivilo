-- ORV-383: the private bucket of the reference pictures. Only where Supabase's storage schema exists: CI
-- and local test databases have none, and skip it. Safe to run twice (K-0455). It says nothing of old
-- versions of an object, which Supabase keeps only where somebody turns them on: with them on, a
-- picture that was removed would still be there. Rollback: the bucket and its files stay; 0030 says what
-- an older app leaves undone.
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('board-pictures', 'board-pictures', false, 4194304, ARRAY['image/webp'])
    ON CONFLICT (id) DO UPDATE
      SET public = false, file_size_limit = 4194304,
          allowed_mime_types = ARRAY['image/webp'];
  END IF;
END
$$;
