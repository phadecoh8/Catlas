import Link from 'next/link';
import {
  ArrowUpRight, Users,
} from 'lucide-react';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function DepartmentDashboardPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['hod']);
  const department = previewMode
    ? 'Preview department'
    : session?.user.department || 'Your department';
  const faculty = previewMode
    ? 'Preview faculty'
    : session?.user.faculty || 'Your faculty';

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="department"
      subtitle="Department students grouped by level and department updates."
      title="Dashboard"
    >
      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-sm text-[var(--color-muted)]">Department</p>
          <h2 className="mt-2 font-[var(--font-heading)] text-2xl font-bold">
            {department}
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            {faculty}
          </p>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Student lists and department updates are scoped to this
            department.
          </p>
        </article>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/department/students"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <Users aria-hidden="true" className="h-5 w-5" />
              Students by level
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            View department students in a section per level.
          </p>
        </Link>
      </section>

      <section className="mt-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <h2 className="font-[var(--font-heading)] text-xl font-bold">
          Department updates
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Post announcements and events for students in your department.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/department/announcements"
          >
            Announcements
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/department/events"
          >
            Events
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/department/accounts"
          >
            Class governor accounts
          </Link>
        </div>
      </section>
    </RoleAdminPageLayout>
  );
}
