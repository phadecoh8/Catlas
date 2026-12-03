-- Add school enrollment review state to existing Catlas Supabase projects.
-- Existing profiles are intentionally marked pending and must be reviewed.
alter table public.profiles
  add column if not exists enrollment_status text;

alter table public.profiles
  add column if not exists reviewed_by uuid,
  add column if not exists reviewed_at timestamptz;

update public.profiles
set enrollment_status = 'pending'
where enrollment_status is null;

alter table public.profiles
  alter column enrollment_status set default 'pending',
  alter column enrollment_status set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_enrollment_status_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_enrollment_status_check
      check (enrollment_status in ('pending', 'accepted', 'declined'));
  end if;
end;
$$;
