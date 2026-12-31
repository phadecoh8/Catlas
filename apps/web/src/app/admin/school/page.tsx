import Link from 'next/link';
import {
  ArrowUpRight,
  Building2,
  DoorOpen,
  MapPin,
  ShoppingBag,
  Users,
} from 'lucide-react';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolDashboardPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['school']);
  const school = previewMode
    ? 'Preview school'
    : session?.user.school || 'Your school';

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="school"
      subtitle="School-wide overview and school administration."
      title="Dashboard"
    >
      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-sm text-[var(--color-muted)]">School</p>
          <h2 className="mt-2 font-[var(--font-heading)] text-2xl font-bold">
            {school}
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Every student list and school record is scoped to this school.
          </p>
        </article>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/school/students"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <Users aria-hidden="true" className="h-5 w-5" />
              Students
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            View all students in your school.
          </p>
        </Link>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/school/buildings"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <Building2 aria-hidden="true" className="h-5 w-5" />
              Buildings
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Add buildings, photos and coordinates.
          </p>
        </Link>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/school/locations"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <MapPin aria-hidden="true" className="h-5 w-5" />
              Locations
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Add places inside your school buildings.
          </p>
        </Link>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/school/essentials"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <ShoppingBag aria-hidden="true" className="h-5 w-5" />
              Essentials
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Add CBT centres, ICT centres, mini marts and relaxation centres.
          </p>
        </Link>
        <Link
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]"
          href="/admin/school/indoor-places"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <DoorOpen aria-hidden="true" className="h-5 w-5" />
              Indoor places
            </span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Add rooms, labs and offices by floor.
          </p>
        </Link>
      </section>

      <section className="mt-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <h2 className="font-[var(--font-heading)] text-xl font-bold">
          School updates
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Post school-wide announcements and events, manage session dates,
          manage essential places and upload buildings, locations and indoor
          places in bulk.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/school/announcements"
          >
            Announcements
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/school/events"
          >
            Events
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/school/session"
          >
            Session dates
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--color-border)] px-4 text-sm font-semibold hover:border-[var(--color-primary)]"
            href="/admin/school/bulk-upload"
          >
            Bulk upload
          </Link>
        </div>
      </section>
    </RoleAdminPageLayout>
  );
}
