import Link from 'next/link';
import {
  ArrowUpRight,
  CalendarDays,
  Users,
} from 'lucide-react';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function ClassGovernorDashboardPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['class_governor']);
  const department = previewMode
    ? 'Preview department'
    : session?.user.department || 'Your department';
  const level = previewMode
    ? 'Preview level'
    : `${session?.user.level || 'Your'} level`;

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="governor"
      subtitle="Class updates and assignments for your department and level."
      title="Dashboard"
    >
      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-sm text-[var(--color-muted)]">Class scope</p>
          <h2 className="mt-2 font-[var(--font-heading)] text-2xl font-bold">
            {department}
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            {level}
          </p>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Student lists and class updates are scoped to this department and
            level.
          </p>
        </article>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/governor/students"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <Users aria-hidden="true" className="h-5 w-5" />
              Students
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            View students in your department and level.
          </p>
        </Link>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/governor/schedule"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <CalendarDays aria-hidden="true" className="h-5 w-5" />
              Weekly timetable
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Upload or replace the recurring timetable for your class.
          </p>
        </Link>
      </section>

      <section className="mt-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <h2 className="font-[var(--font-heading)] text-xl font-bold">
          Class updates and assignments
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Post class updates and assignment deadlines for students in your
          department and level.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/governor/classes"
          >
            Class updates
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/governor/assignments"
          >
            Assignments
          </Link>
        </div>
      </section>
    </RoleAdminPageLayout>
  );
}
