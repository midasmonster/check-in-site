-- ============================================================================
-- V1 SPOTTING — 0005 · Storage
--
-- Instagram Graph API media URLs are short-lived signed CDN links. The sync
-- copies each image into this bucket so the public grid keeps working long
-- after the original URL expires.
--
-- The bucket is public-read (the same images are already public on Instagram)
-- and writable only by the service role running the sync.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'instagram-media',
  'instagram-media',
  true,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public read of cached media.
drop policy if exists "instagram_media_public_read" on storage.objects;
create policy "instagram_media_public_read"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'instagram-media');

-- No INSERT/UPDATE/DELETE policy is defined for anon or authenticated, so only
-- the service role (which bypasses RLS) can write cached media.
