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

export default async function FacultyDashboardPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['faculty']);
  const faculty = previewMode
    ? 'Preview faculty'
    : session?.user.faculty || 'Your faculty';

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="faculty"
      subtitle="Faculty student overview and faculty updates."
      title="Dashboard"
    >
      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-sm text-[var(--color-muted)]">Faculty</p>
          <h2 className="mt-2 font-[var(--font-heading)] text-2xl font-bold">
            {faculty}
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Student lists and faculty updates are scoped to this faculty.
          </p>
        </article>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/faculty/students"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <Users aria-hidden="true" className="h-5 w-5" />
              Faculty students
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            View students across every department in your faculty.
          </p>
        </Link>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/faculty/accounts"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <Users aria-hidden="true" className="h-5 w-5" />
              HOD accounts
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Create and manage department HOD accounts in your faculty.
          </p>
        </Link>
      </section>

      <section className="mt-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <h2 className="font-[var(--font-heading)] text-xl font-bold">
          Faculty updates
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Post announcements and events for students in your faculty.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/faculty/announcements"
          >
            Announcements
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/faculty/events"
          >
            Events
          </Link>
        </div>
      </section>
    </RoleAdminPageLayout>
  );
}
