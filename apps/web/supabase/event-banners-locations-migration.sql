-- Add event banner images and campus or outside-campus locations.
-- Safe to run once on an existing Catlas Supabase project.
begin;

alter table public.events
  add column if not exists banner_url text,
  add column if not exists banner_public_id text,
  add column if not exists location_type text not null default 'none',
  add column if not exists campus_location_id uuid,
  add column if not exists campus_location_name text,
  add column if not exists outside_location text;

alter table public.events
  drop constraint if exists events_location_type_check;
alter table public.events
  add constraint events_location_type_check check (
    location_type in ('none', 'campus', 'outside')
  );

commit;
