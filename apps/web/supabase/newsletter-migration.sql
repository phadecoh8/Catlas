-- Add the Catlas newsletter subscriber list to an existing Supabase project.
-- Safe to run more than once.
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'unsubscribed')),
  confirm_token text not null unique,
  unsubscribe_token text not null unique,
  consented_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists newsletter_subscribers_email_unique
  on public.newsletter_subscribers (lower(email));

create index if not exists newsletter_subscribers_status_idx
  on public.newsletter_subscribers (status, created_at desc);

alter table public.newsletter_subscribers enable row level security;

revoke all on public.newsletter_subscribers from public;
revoke all on public.newsletter_subscribers from anon;
revoke all on public.newsletter_subscribers from authenticated;
grant select, insert, update, delete
  on public.newsletter_subscribers to service_role;

drop trigger if exists newsletter_subscribers_updated_at
  on public.newsletter_subscribers;
create trigger newsletter_subscribers_updated_at
  before update on public.newsletter_subscribers
  for each row execute function public.touch_updated_at();
