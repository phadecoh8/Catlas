-- Run once in the Catlas Supabase SQL Editor for an existing project.
-- Adds role-dependent profile scopes, first-login password flags, a
-- student-only signup trigger and the minimal audit log table.
-- This migration is safe to run more than once.

alter table public.profiles
  drop constraint if exists profiles_role_scope_check;

alter table public.profiles
  alter column school_id drop not null,
  alter column faculty_id drop not null,
  alter column department_id drop not null,
  alter column phone drop not null,
  alter column level drop not null,
  alter column consented_at drop not null;

alter table public.profiles
  add column if not exists must_change_password boolean not null default false;

alter table public.profiles
  drop constraint if exists profiles_level_check;

alter table public.profiles
  add constraint profiles_level_check check (
    level is null or (level between 100 and 800 and level % 100 = 0)
  );

alter table public.profiles
  add constraint profiles_role_scope_check check (
    (
      role = 'founder'
      and school_id is null
      and faculty_id is null
      and department_id is null
      and level is null
    )
    or (
      role = 'vc'
      and school_id is not null
      and faculty_id is null
      and department_id is null
      and level is null
    )
    or (
      role = 'dean'
      and school_id is not null
      and faculty_id is not null
      and department_id is null
      and level is null
    )
    or (
      role in ('hod', 'committee')
      and school_id is not null
      and faculty_id is not null
      and department_id is not null
      and level is null
    )
    or (
      role in ('student', 'class_governor')
      and school_id is not null
      and faculty_id is not null
      and department_id is not null
      and level is not null
    )
  );

create index if not exists profiles_school_role_idx
  on public.profiles (school_id, role);

create index if not exists profiles_faculty_idx
  on public.profiles (faculty_id);

create index if not exists profiles_department_level_idx
  on public.profiles (department_id, level);

create or replace function public.create_student_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_school_id uuid :=
    (new.raw_user_meta_data ->> 'school_id')::uuid;
  selected_faculty_id uuid :=
    (new.raw_user_meta_data ->> 'faculty_id')::uuid;
  selected_department_id uuid :=
    (new.raw_user_meta_data ->> 'department_id')::uuid;
begin
  if coalesce(
    new.raw_user_meta_data ->> 'account_type',
    ''
  ) <> 'student' then
    return new;
  end if;

  if not exists (
    select 1
    from public.schools as school
    join public.faculties as faculty
      on faculty.school_id = school.id
    join public.departments as department
      on department.faculty_id = faculty.id
      and department.school_id = school.id
    where school.id = selected_school_id
      and faculty.id = selected_faculty_id
      and department.id = selected_department_id
      and school.is_active
      and faculty.is_active
      and department.is_active
  ) then
    raise exception 'The selected campus details are unavailable';
  end if;

  insert into public.profiles (
    id,
    school_id,
    faculty_id,
    department_id,
    role,
    surname,
    first_name,
    phone,
    level,
    jamb_reg_no,
    consented_at
  )
  values (
    new.id,
    selected_school_id,
    selected_faculty_id,
    selected_department_id,
    'student',
    trim(new.raw_user_meta_data ->> 'surname'),
    trim(new.raw_user_meta_data ->> 'first_name'),
    trim(new.raw_user_meta_data ->> 'phone'),
    (new.raw_user_meta_data ->> 'level')::smallint,
    nullif(trim(new.raw_user_meta_data ->> 'jamb_reg_no'), ''),
    now()
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_student_profile();

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools (id),
  category text not null default 'system'
    check (category in (
      'auth',
      'ai',
      'enrollment',
      'admin_action',
      'system',
      'console'
    )),
  severity text not null default 'info'
    check (severity in ('info', 'warn', 'critical')),
  result text not null default 'ok'
    check (result in ('ok', 'failed')),
  request_id text,
  actor_role text not null,
  actor_ref text not null,
  action text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

alter table public.audit_log
  add column if not exists school_id uuid references public.schools (id);

create index if not exists audit_log_created_at_idx
  on public.audit_log (created_at desc);

create index if not exists audit_log_category_created_at_idx
  on public.audit_log (category, created_at desc);

create index if not exists audit_log_school_created_at_idx
  on public.audit_log (school_id, created_at desc);

alter table public.audit_log enable row level security;

revoke all on public.audit_log from public, anon, authenticated;
grant select, insert on public.audit_log to service_role;
