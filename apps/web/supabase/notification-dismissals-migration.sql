-- Student notification dismissals for the durable "Clear notifications"
-- action. Safe to run once on the existing Catlas Supabase project.
begin;

create table if not exists public.notification_dismissals (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id)
    on delete cascade,
  user_id uuid not null references public.profiles (id)
    on delete cascade,
  notification_key text not null,
  dismissed_at timestamptz not null default now(),
  unique (user_id, notification_key)
);

create index if not exists notification_dismissals_user_school_idx
  on public.notification_dismissals (school_id, user_id);

alter table public.notification_dismissals enable row level security;

revoke all on public.notification_dismissals
  from public, anon, authenticated;

grant all on public.notification_dismissals to service_role;

commit;
