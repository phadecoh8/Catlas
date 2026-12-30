-- Run this script in the Supabase SQL Editor for the Catlas project.
create extension if not exists pgcrypto;

create table if not exists public.waitlist_signups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  school text not null,
  faculty text not null,
  department text not null,
  level text not null,
  email text not null,
  consented_at timestamptz not null,
  created_at timestamptz not null default now()
);

create unique index if not exists waitlist_signups_email_unique
  on public.waitlist_signups (lower(email));

alter table public.waitlist_signups enable row level security;

revoke all on table public.waitlist_signups from public;
revoke all on table public.waitlist_signups from anon;
revoke all on table public.waitlist_signups from authenticated;

grant select, insert on table public.waitlist_signups to service_role;

-- Student accounts use Supabase Auth. Profiles contain only campus details;
-- passwords and verified email addresses remain in auth.users.
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists schools_name_unique
  on public.schools (lower(name));

create table if not exists public.faculties (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, school_id)
);

create unique index if not exists faculties_school_name_unique
  on public.faculties (school_id, lower(name));

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  faculty_id uuid not null,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, school_id, faculty_id),
  foreign key (faculty_id, school_id)
    references public.faculties (id, school_id)
);

create unique index if not exists departments_faculty_name_unique
  on public.departments (faculty_id, lower(name));

-- Seed the demo school and pilot faculties from README.md.
insert into public.schools (name)
values ('Federal University, Oye-Ekiti (Ikole Campus)')
on conflict (lower(name)) do nothing;

insert into public.faculties (school_id, name)
select school.id, faculty.name
from public.schools as school
cross join (
  values
    ('Faculty of Engineering'),
    ('Faculty of CIESA')
) as faculty(name)
where lower(school.name) = lower(
  'Federal University, Oye-Ekiti (Ikole Campus)'
)
on conflict (school_id, lower(name)) do nothing;

insert into public.departments (school_id, faculty_id, name)
select school.id, faculty.id, department.name
from public.schools as school
join public.faculties as faculty
  on faculty.school_id = school.id
cross join (
  values
    ('Faculty of Engineering', 'Mechanical Engineering'),
    ('Faculty of Engineering', 'Material Engineering'),
    ('Faculty of CIESA', 'Mechatronics Engineering'),
    ('Faculty of CIESA', 'Computer Engineering')
) as department(faculty_name, name)
where lower(school.name) = lower(
  'Federal University, Oye-Ekiti (Ikole Campus)'
)
  and lower(faculty.name) = lower(department.faculty_name)
on conflict (faculty_id, lower(name)) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  school_id uuid references public.schools (id),
  faculty_id uuid,
  department_id uuid,
  role text not null default 'student'
    check (role in (
      'student',
      'class_governor',
      'hod',
      'faculty',
      'school',
      'founder'
    )),
  surname text not null,
  first_name text not null,
  phone text,
  level smallint check (
    level is null or (level between 100 and 800 and level % 100 = 0)
  ),
  jamb_reg_no text,
  matric_no text,
  avatar_url text,
  avatar_public_id text,
  consented_at timestamptz,
  must_change_password boolean not null default false,
  enrollment_status text not null default 'accepted'
    check (enrollment_status in ('pending', 'accepted', 'declined')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (faculty_id, school_id)
    references public.faculties (id, school_id),
  foreign key (department_id, school_id, faculty_id)
    references public.departments (id, school_id, faculty_id),
  constraint profiles_role_scope_check check (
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
  )
);

create index if not exists profiles_school_role_idx
  on public.profiles (school_id, role);

create index if not exists profiles_faculty_idx
  on public.profiles (faculty_id);

create index if not exists profiles_department_level_idx
  on public.profiles (department_id, level);

create unique index if not exists profiles_jamb_number_unique
  on public.profiles (school_id, lower(jamb_reg_no))
  where jamb_reg_no is not null;

create unique index if not exists profiles_matric_number_unique
  on public.profiles (school_id, lower(matric_no))
  where matric_no is not null;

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

create index if not exists audit_log_created_at_idx
  on public.audit_log (created_at desc);

create index if not exists audit_log_category_created_at_idx
  on public.audit_log (category, created_at desc);

create index if not exists audit_log_school_created_at_idx
  on public.audit_log (school_id, created_at desc);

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

create table if not exists public.academic_sessions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null unique references public.schools (id)
    on delete cascade,
  name text not null default 'Current session',
  ends_on date not null,
  semester_one_starts_on date,
  semester_one_ends_on date,
  semester_two_starts_on date,
  semester_two_ends_on date,
  next_starts_on date not null,
  status text not null default 'active'
    check (status in ('active', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id)
    on delete cascade,
  faculty_id uuid,
  department_id uuid,
  scope text not null check (scope in ('school', 'faculty', 'department')),
  title text not null,
  body text not null,
  banner_url text,
  banner_public_id text,
  ends_on date,
  author_role text not null,
  posted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (faculty_id, school_id)
    references public.faculties (id, school_id),
  foreign key (department_id, school_id, faculty_id)
    references public.departments (id, school_id, faculty_id)
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id)
    on delete cascade,
  faculty_id uuid,
  department_id uuid,
  scope text not null check (scope in ('school', 'faculty', 'department')),
  title text not null,
  description text,
  venue text,
  banner_url text,
  banner_public_id text,
  location_type text not null default 'none'
    check (location_type in ('none', 'campus', 'outside')),
  campus_location_id uuid,
  campus_location_name text,
  outside_location text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  author_role text not null,
  posted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (faculty_id, school_id)
    references public.faculties (id, school_id),
  foreign key (department_id, school_id, faculty_id)
    references public.departments (id, school_id, faculty_id)
);

alter table public.announcements
  drop constraint if exists announcements_scope_check;
alter table public.announcements
  add constraint announcements_scope_check check (
    (scope = 'school' and faculty_id is null and department_id is null)
    or (
      scope = 'faculty'
      and faculty_id is not null
      and department_id is null
    )
    or (
      scope = 'department'
      and faculty_id is not null
      and department_id is not null
    )
  );

alter table public.events
  drop constraint if exists events_scope_check;
alter table public.events
  add constraint events_scope_check check (
    (scope = 'school' and faculty_id is null and department_id is null)
    or (
      scope = 'faculty'
      and faculty_id is not null
      and department_id is null
    )
    or (
      scope = 'department'
      and faculty_id is not null
      and department_id is not null
    )
  );

create table if not exists public.class_updates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id)
    on delete cascade,
  faculty_id uuid not null,
  department_id uuid not null,
  level smallint not null
    check (level between 100 and 800 and level % 100 = 0),
  course_code text not null,
  course_title text not null,
  venue text not null,
  location_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'cancelled', 'moved')),
  previous_starts_at timestamptz,
  previous_ends_at timestamptz,
  previous_venue text,
  previous_location_id uuid,
  notes text,
  posted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (department_id, school_id, faculty_id)
    references public.departments (id, school_id, faculty_id)
);

create table if not exists public.weekly_class_schedules (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id)
    on delete cascade,
  faculty_id uuid not null,
  department_id uuid not null,
  level smallint not null
    check (level between 100 and 800 and level % 100 = 0),
  schedule jsonb not null
    check (
      jsonb_typeof(schedule) = 'array'
      and jsonb_array_length(schedule) between 1 and 100
    ),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, department_id, level),
  foreign key (department_id, school_id, faculty_id)
    references public.departments (id, school_id, faculty_id)
    on delete cascade
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id)
    on delete cascade,
  faculty_id uuid not null,
  department_id uuid not null,
  level smallint not null
    check (level between 100 and 800 and level % 100 = 0),
  course_code text not null,
  title text not null,
  deadline_at timestamptz not null,
  submission_mode text not null default 'in_school'
    check (submission_mode in ('online', 'in_school')),
  submission_location_id uuid,
  submission_details text,
  notes text,
  posted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (department_id, school_id, faculty_id)
    references public.departments (id, school_id, faculty_id)
);

-- location_id holds a building or location id so one bookmark table can save
-- either kind of campus place. Existence is checked by the API in the
-- signed-in student's school before insert.
create table if not exists public.bookmarks (
  user_id uuid not null references public.profiles (id)
    on delete cascade,
  location_id uuid not null,
  school_id uuid not null references public.schools (id)
    on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, location_id)
);

create index if not exists academic_sessions_school_idx
  on public.academic_sessions (school_id);

create index if not exists announcements_school_created_idx
  on public.announcements (school_id, created_at desc);

create index if not exists announcements_school_scope_idx
  on public.announcements (school_id, faculty_id, department_id);

create index if not exists events_school_starts_idx
  on public.events (school_id, starts_at);

create index if not exists events_school_ends_idx
  on public.events (school_id, ends_at);

create index if not exists events_school_scope_idx
  on public.events (school_id, faculty_id, department_id);

create index if not exists class_updates_scope_starts_idx
  on public.class_updates (
    school_id,
    department_id,
    level,
    starts_at
  );

create index if not exists class_updates_scope_ends_idx
  on public.class_updates (
    school_id,
    department_id,
    level,
    ends_at
  );

create index if not exists announcements_school_ends_idx
  on public.announcements (school_id, ends_on);

create index if not exists assignments_scope_deadline_idx
  on public.assignments (
    school_id,
    department_id,
    level,
    deadline_at
  );

create index if not exists bookmarks_school_user_idx
  on public.bookmarks (school_id, user_id);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id)
    on delete cascade,
  faculty_id uuid not null,
  department_id uuid not null,
  user_id uuid not null references public.profiles (id)
    on delete cascade,
  message text not null,
  status text not null default 'open'
    check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (faculty_id, school_id)
    references public.faculties (id, school_id),
  foreign key (department_id, school_id, faculty_id)
    references public.departments (id, school_id, faculty_id)
);

create index if not exists feedback_school_created_idx
  on public.feedback (school_id, created_at desc);

create index if not exists feedback_school_scope_idx
  on public.feedback (school_id, faculty_id, department_id);

-- notification_keys hold generated content/reminder keys scoped per user.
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

-- notification_dismissals hide cleared keys per user until new keys appear.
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

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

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

drop trigger if exists academic_sessions_updated_at
  on public.academic_sessions;
create trigger academic_sessions_updated_at
  before update on public.academic_sessions
  for each row execute function public.touch_updated_at();

drop trigger if exists announcements_updated_at on public.announcements;
create trigger announcements_updated_at
  before update on public.announcements
  for each row execute function public.touch_updated_at();

drop trigger if exists events_updated_at on public.events;
create trigger events_updated_at
  before update on public.events
  for each row execute function public.touch_updated_at();

drop trigger if exists class_updates_updated_at on public.class_updates;
create trigger class_updates_updated_at
  before update on public.class_updates
  for each row execute function public.touch_updated_at();

drop trigger if exists weekly_class_schedules_updated_at
  on public.weekly_class_schedules;
create trigger weekly_class_schedules_updated_at
  before update on public.weekly_class_schedules
  for each row execute function public.touch_updated_at();

drop trigger if exists assignments_updated_at on public.assignments;
create trigger assignments_updated_at
  before update on public.assignments
  for each row execute function public.touch_updated_at();

drop trigger if exists feedback_updated_at on public.feedback;
create trigger feedback_updated_at
  before update on public.feedback
  for each row execute function public.touch_updated_at();

drop trigger if exists reports_updated_at on public.reports;
create trigger reports_updated_at
  before update on public.reports
  for each row execute function public.touch_updated_at();

drop trigger if exists newsletter_subscribers_updated_at
  on public.newsletter_subscribers;
create trigger newsletter_subscribers_updated_at
  before update on public.newsletter_subscribers
  for each row execute function public.touch_updated_at();

alter table public.schools enable row level security;
alter table public.faculties enable row level security;
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.student_list_entries enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.audit_log enable row level security;
alter table public.buildings enable row level security;
alter table public.locations enable row level security;
alter table public.indoor_places enable row level security;
alter table public.academic_sessions enable row level security;
alter table public.announcements enable row level security;
alter table public.events enable row level security;
alter table public.class_updates enable row level security;
alter table public.weekly_class_schedules enable row level security;
alter table public.assignments enable row level security;
alter table public.bookmarks enable row level security;
alter table public.feedback enable row level security;
alter table public.notification_reads enable row level security;
alter table public.notification_dismissals enable row level security;
alter table public.reports enable row level security;

drop policy if exists "Active schools are visible" on public.schools;
create policy "Active schools are visible"
  on public.schools for select to anon, authenticated
  using (is_active);

drop policy if exists "Active faculties are visible" on public.faculties;
create policy "Active faculties are visible"
  on public.faculties for select to anon, authenticated
  using (is_active);

drop policy if exists "Active departments are visible" on public.departments;
create policy "Active departments are visible"
  on public.departments for select to anon, authenticated
  using (is_active);

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Users can update their own student profile" on public.profiles;
create policy "Users can update their own student profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and role = 'student')
  with check (id = (select auth.uid()) and role = 'student');

revoke all on public.schools from public, anon, authenticated;
revoke all on public.faculties from public, anon, authenticated;
revoke all on public.departments from public, anon, authenticated;
revoke all on public.profiles from public, anon, authenticated;
revoke all on public.student_list_entries from public, anon, authenticated;
revoke all on public.newsletter_subscribers from public, anon, authenticated;
revoke all on public.audit_log from public, anon, authenticated;
revoke all on public.buildings from public, anon, authenticated;
revoke all on public.locations from public, anon, authenticated;
revoke all on public.indoor_places from public, anon, authenticated;
revoke all on public.academic_sessions from public, anon, authenticated;
revoke all on public.announcements from public, anon, authenticated;
revoke all on public.events from public, anon, authenticated;
revoke all on public.class_updates from public, anon, authenticated;
revoke all on public.weekly_class_schedules from public, anon, authenticated;
revoke all on public.assignments from public, anon, authenticated;
revoke all on public.bookmarks from public, anon, authenticated;
revoke all on public.feedback from public, anon, authenticated;
revoke all on public.notification_reads from public, anon, authenticated;
revoke all on public.notification_dismissals from public, anon, authenticated;
revoke all on public.reports from public, anon, authenticated;

grant select on public.schools to anon, authenticated;
grant select on public.faculties to anon, authenticated;
grant select on public.departments to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (surname, first_name, phone)
  on public.profiles to authenticated;

grant all on public.schools to service_role;
grant all on public.faculties to service_role;
grant all on public.departments to service_role;
grant all on public.profiles to service_role;
grant select, insert, update, delete
  on public.student_list_entries to service_role;
grant all on public.newsletter_subscribers to service_role;
grant select, insert on public.audit_log to service_role;
grant all on public.buildings to service_role;
grant all on public.locations to service_role;
grant all on public.indoor_places to service_role;
grant all on public.academic_sessions to service_role;
grant all on public.announcements to service_role;
grant all on public.events to service_role;
grant all on public.class_updates to service_role;
grant all on public.weekly_class_schedules to service_role;
grant all on public.assignments to service_role;
grant all on public.bookmarks to service_role;
grant all on public.feedback to service_role;
grant all on public.notification_reads to service_role;
grant all on public.notification_dismissals to service_role;
grant all on public.reports to service_role;
