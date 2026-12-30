-- Rename the dashboard role from VC to School and add school content tables.
-- Safe to run once on an existing Catlas Supabase project.
begin;

alter table public.profiles
  drop constraint if exists profiles_role_scope_check;
alter table public.profiles
  drop constraint if exists profiles_role_check;

update public.profiles
set role = 'school'
where role = 'vc';

alter table public.profiles
  add constraint profiles_role_check check (role in (
    'student',
    'class_governor',
    'committee',
    'hod',
    'dean',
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

alter table public.profiles
  add column if not exists avatar_public_id text;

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
  location_id uuid references public.locations (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'cancelled', 'moved')),
  previous_starts_at timestamptz,
  previous_ends_at timestamptz,
  previous_venue text,
  previous_location_id uuid references public.locations (id)
    on delete set null,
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
  submission_location_id uuid references public.locations (id)
    on delete set null,
  notes text,
  posted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (department_id, school_id, faculty_id)
    references public.departments (id, school_id, faculty_id)
);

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

alter table public.academic_sessions enable row level security;
alter table public.announcements enable row level security;
alter table public.events enable row level security;
alter table public.class_updates enable row level security;
alter table public.weekly_class_schedules enable row level security;
alter table public.assignments enable row level security;
alter table public.bookmarks enable row level security;

revoke all on public.academic_sessions from public, anon, authenticated;
revoke all on public.announcements from public, anon, authenticated;
revoke all on public.events from public, anon, authenticated;
revoke all on public.class_updates from public, anon, authenticated;
revoke all on public.weekly_class_schedules from public, anon, authenticated;
revoke all on public.assignments from public, anon, authenticated;
revoke all on public.bookmarks from public, anon, authenticated;

grant all on public.academic_sessions to service_role;
grant all on public.announcements to service_role;
grant all on public.events to service_role;
grant all on public.class_updates to service_role;
grant all on public.weekly_class_schedules to service_role;
grant all on public.assignments to service_role;
grant all on public.bookmarks to service_role;

commit;
