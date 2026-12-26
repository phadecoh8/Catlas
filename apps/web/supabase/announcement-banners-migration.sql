alter table public.announcements
  add column if not exists banner_url text,
  add column if not exists banner_public_id text;
