-- Apply the role hierarchy and School enrollment review to an existing
-- Catlas Supabase project. Safe to run more than once.
alter table public.profiles
  add column if not exists enrollment_status text;
alter table public.profiles
  add column if not exists reviewed_by uuid references public.profiles (id)
    on delete set null;
alter table public.profiles
  add column if not exists reviewed_at timestamptz;

-- Existing students stay active; new students start with the trigger status.
update public.profiles
set enrollment_status = 'accepted'
where enrollment_status is null;

alter table public.profiles
  alter column enrollment_status set default 'accepted',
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

alter table public.profiles
  drop constraint if exists profiles_role_check;
alter table public.profiles
  drop constraint if exists profiles_role_scope_check;

update public.profiles
set role = case lower(trim(role))
  when 'dean' then 'faculty'
  when 'committee' then 'hod'
  when 'department_committee' then 'hod'
  when 'vc' then 'school'
  when 'vice_chancellor' then 'school'
  when 'governor' then 'class_governor'
  else lower(trim(role))
end
where role in (
  'dean',
  'committee',
  'department_committee',
  'vc',
  'vice_chancellor',
  'governor',
  'Dean',
  'Committee'
);

update public.announcements
set author_role = case lower(trim(author_role))
  when 'dean' then 'faculty'
  when 'committee' then 'hod'
  when 'department_committee' then 'hod'
  else lower(trim(author_role))
end
where lower(trim(author_role)) in (
  'dean',
  'committee',
  'department_committee'
);

update public.events
set author_role = case lower(trim(author_role))
  when 'dean' then 'faculty'
  when 'committee' then 'hod'
  when 'department_committee' then 'hod'
  else lower(trim(author_role))
end
where lower(trim(author_role)) in (
  'dean',
  'committee',
  'department_committee'
);

alter table public.profiles
  add constraint profiles_role_check check (role in (
    'student',
    'class_governor',
    'hod',
    'faculty',
    'school',
    'founder'
  ));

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
      role = 'school'
      and school_id is not null
      and faculty_id is null
      and department_id is null
      and level is null
    )
    or (
      role = 'faculty'
      and school_id is not null
      and faculty_id is not null
      and department_id is null
      and level is null
    )
    or (
      role = 'hod'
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

create table if not exists public.student_list_entries (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  faculty_id uuid not null,
  department_id uuid not null,
  level smallint not null
    check (level between 100 and 800 and level % 100 = 0),
  surname text not null,
  first_name text not null,
  email text,
  jamb_reg_no text,
  matric_no text,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (faculty_id, school_id)
    references public.faculties (id, school_id),
  foreign key (department_id, school_id, faculty_id)
    references public.departments (id, school_id, faculty_id)
);

create index if not exists student_list_entries_school_idx
  on public.student_list_entries (school_id, department_id, level);

create unique index if not exists student_list_entries_email_unique
  on public.student_list_entries (school_id, lower(email))
  where email is not null;

create unique index if not exists student_list_entries_jamb_unique
  on public.student_list_entries (school_id, lower(jamb_reg_no))
  where jamb_reg_no is not null;

create unique index if not exists student_list_entries_matric_unique
  on public.student_list_entries (school_id, lower(matric_no))
  where matric_no is not null;

alter table public.student_list_entries enable row level security;

revoke all on public.student_list_entries from public;
revoke all on public.student_list_entries from anon;
revoke all on public.student_list_entries from authenticated;
grant select, insert, update, delete
  on public.student_list_entries to service_role;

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
  student_surname text :=
    trim(coalesce(new.raw_user_meta_data ->> 'surname', ''));
  student_first_name text :=
    trim(coalesce(new.raw_user_meta_data ->> 'first_name', ''));
  student_level smallint :=
    (new.raw_user_meta_data ->> 'level')::smallint;
  student_jamb text := nullif(
    lower(trim(coalesce(new.raw_user_meta_data ->> 'jamb_reg_no', ''))),
    ''
  );
  student_matric text := nullif(
    lower(trim(coalesce(new.raw_user_meta_data ->> 'matric_no', ''))),
    ''
  );
  is_preapproved boolean := false;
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

  select exists (
    select 1
    from public.student_list_entries as entry
    where entry.school_id = selected_school_id
      and (
        (
          entry.email is not null
          and lower(trim(entry.email)) = lower(coalesce(new.email, ''))
        )
        or (
          student_jamb is not null
          and entry.jamb_reg_no is not null
          and lower(trim(entry.jamb_reg_no)) = student_jamb
        )
        or (
          student_matric is not null
          and entry.matric_no is not null
          and lower(trim(entry.matric_no)) = student_matric
        )
        or (
          entry.department_id = selected_department_id
          and entry.level = student_level
          and lower(trim(entry.surname)) = lower(student_surname)
          and lower(trim(entry.first_name)) = lower(student_first_name)
        )
      )
  ) into is_preapproved;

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
    matric_no,
    consented_at,
    enrollment_status,
    reviewed_at
  )
  values (
    new.id,
    selected_school_id,
    selected_faculty_id,
    selected_department_id,
    'student',
    student_surname,
    student_first_name,
    trim(new.raw_user_meta_data ->> 'phone'),
    student_level,
    nullif(trim(new.raw_user_meta_data ->> 'jamb_reg_no'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'matric_no'), ''),
    now(),
    case when is_preapproved then 'accepted' else 'pending' end,
    case when is_preapproved then now() else null end
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_student_profile();
