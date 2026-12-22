-- Remove school enrollment review from an existing Catlas Supabase project.
-- New student profiles are active as soon as the account is created, so
-- pending, accepted and declined states are no longer stored.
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

alter table public.profiles
  drop column if exists enrollment_status,
  drop column if exists reviewed_by,
  drop column if exists reviewed_at;

-- Align the demo school name with the live project.
update public.schools
set name = 'Federal University, Oye-Ekiti (Ikole Campus)'
where lower(name) = lower('Federal University of Oye, Ikole Campus')
  and not exists (
    select 1
    from public.schools
    where lower(name) = lower(
      'Federal University, Oye-Ekiti (Ikole Campus)'
    )
  );
