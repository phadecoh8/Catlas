-- Run once in the Catlas Supabase SQL Editor for an existing project.
-- Adds buildings, locations and indoor places for the VC dashboard and
-- student app. This migration is safe to run more than once.

create table if not exists public.buildings (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  name text not null,
  description text,
  photo_url text,
  photo_public_id text,
  lat double precision,
  lng double precision,
  opening_hours text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, school_id),
  constraint buildings_lat_check check (
    lat is null or (lat between -90 and 90)
  ),
  constraint buildings_lng_check check (
    lng is null or (lng between -180 and 180)
  )
);

create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  building_id uuid not null,
  name text not null,
  category text,
  description text,
  photo_url text,
  photo_public_id text,
  lat double precision,
  lng double precision,
  visitor_accessible boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint locations_lat_check check (
    lat is null or (lat between -90 and 90)
  ),
  constraint locations_lng_check check (
    lng is null or (lng between -180 and 180)
  ),
  foreign key (building_id, school_id)
    references public.buildings (id, school_id)
    on delete cascade
);

create table if not exists public.indoor_places (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  building_id uuid not null,
  floor text not null,
  name text not null,
  type text,
  description text,
  photo_url text,
  photo_public_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (building_id, school_id)
    references public.buildings (id, school_id)
    on delete cascade
);

create index if not exists buildings_school_idx
  on public.buildings (school_id);

create index if not exists locations_school_idx
  on public.locations (school_id);

create index if not exists locations_building_idx
  on public.locations (building_id);

create index if not exists locations_school_visitor_idx
  on public.locations (school_id, visitor_accessible);

create index if not exists indoor_places_school_idx
  on public.indoor_places (school_id);

create index if not exists indoor_places_building_idx
  on public.indoor_places (building_id);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists buildings_updated_at on public.buildings;
create trigger buildings_updated_at
  before update on public.buildings
  for each row execute function public.touch_updated_at();

drop trigger if exists locations_updated_at on public.locations;
create trigger locations_updated_at
  before update on public.locations
  for each row execute function public.touch_updated_at();

drop trigger if exists indoor_places_updated_at on public.indoor_places;
create trigger indoor_places_updated_at
  before update on public.indoor_places
  for each row execute function public.touch_updated_at();

alter table public.buildings enable row level security;
alter table public.locations enable row level security;
alter table public.indoor_places enable row level security;

revoke all on public.buildings from public, anon, authenticated;
revoke all on public.locations from public, anon, authenticated;
revoke all on public.indoor_places from public, anon, authenticated;

grant all on public.buildings to service_role;
grant all on public.locations to service_role;
grant all on public.indoor_places to service_role;
