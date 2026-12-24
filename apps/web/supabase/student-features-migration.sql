-- Student notifications read state, reported problems, assignment submission
-- modes and building-or-location links. Safe to run once on the existing
-- Catlas Supabase project.
begin;

create table if not exists public.notification_reads (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id)
    on delete cascade,
  user_id uuid not null references public.profiles (id)
    on delete cascade,
  notification_key text not null,
  read_at timestamptz not null default now(),
  unique (user_id, notification_key)
);

create index if not exists notification_reads_user_school_idx
  on public.notification_reads (school_id, user_id);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id)
    on delete cascade,
  location_id uuid not null,
  location_name text not null,
  reporter_id uuid references public.profiles (id)
    on delete set null,
  type text not null check (type in (
    'wrong_location',
    'wrong_photo',
    'wrong_details',
    'app_bug',
    'other'
  )),
  note text,
  status text not null default 'open'
    check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reports_school_created_idx
  on public.reports (school_id, created_at desc);

create index if not exists reports_school_status_idx
  on public.reports (school_id, status);

drop trigger if exists reports_updated_at on public.reports;
create trigger reports_updated_at
  before update on public.reports
  for each row execute function public.touch_updated_at();

alter table public.notification_reads enable row level security;
alter table public.reports enable row level security;

revoke all on public.notification_reads
  from public, anon, authenticated;
revoke all on public.reports
  from public, anon, authenticated;

grant all on public.notification_reads to service_role;
grant all on public.reports to service_role;

alter table public.assignments
  add column if not exists submission_mode text not null
    default 'in_school';
alter table public.assignments
  add column if not exists submission_details text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'assignments_submission_mode_check'
  ) then
    alter table public.assignments
      add constraint assignments_submission_mode_check
      check (submission_mode in ('online', 'in_school'));
  end if;
end
$$;

alter table public.class_updates
  drop constraint if exists class_updates_location_id_fkey;
alter table public.class_updates
  drop constraint if exists class_updates_previous_location_id_fkey;
alter table public.assignments
  drop constraint if exists assignments_submission_location_id_fkey;

commit;
