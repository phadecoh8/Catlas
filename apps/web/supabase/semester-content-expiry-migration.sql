-- Add semester dates and announcement expiry to existing Catlas projects.
begin;

alter table public.academic_sessions
  add column if not exists semester_one_starts_on date,
  add column if not exists semester_one_ends_on date,
  add column if not exists semester_two_starts_on date,
  add column if not exists semester_two_ends_on date;

alter table public.announcements
  add column if not exists ends_on date;

create index if not exists announcements_school_ends_idx
  on public.announcements (school_id, ends_on);

create index if not exists events_school_ends_idx
  on public.events (school_id, ends_at);

create index if not exists class_updates_scope_ends_idx
  on public.class_updates (
    school_id,
    department_id,
    level,
    ends_at
  );

commit;
