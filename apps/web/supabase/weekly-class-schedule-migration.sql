-- Store each class governor's weekly recurring timetable.
begin;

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

drop trigger if exists weekly_class_schedules_updated_at
  on public.weekly_class_schedules;
create trigger weekly_class_schedules_updated_at
  before update on public.weekly_class_schedules
  for each row execute function public.touch_updated_at();

alter table public.weekly_class_schedules enable row level security;

revoke all on public.weekly_class_schedules
  from public, anon, authenticated;
grant all on public.weekly_class_schedules to service_role;

commit;
