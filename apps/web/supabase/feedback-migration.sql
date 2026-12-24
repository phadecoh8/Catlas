-- Add school-scoped user feedback for School, Dean, Department and founder.
-- Safe to run once on the existing Catlas Supabase project.
begin;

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

drop trigger if exists feedback_updated_at on public.feedback;
create trigger feedback_updated_at
  before update on public.feedback
  for each row execute function public.touch_updated_at();

alter table public.feedback enable row level security;

revoke all on public.feedback from public, anon, authenticated;

grant all on public.feedback to service_role;

commit;
