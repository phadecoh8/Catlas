'use client';

import Link from 'next/link';
import {
  useEffect,
  useState,
} from 'react';
import {
  ArrowUpRight,
  Building2,
  FileText,
  MessageSquare,
  School,
  Users,
} from 'lucide-react';
import {
  FounderPageLayout,
} from '@/components/admin/founder-page-layout';

type PreviewProps = {
  previewMode: boolean;
};

type SchoolCount = {
  id: string;
  name: string;
  isActive: boolean;
  registeredUsers: number;
  students: number;
  dashboardAccounts: number;
};

type FounderCounts = {
  totals: {
    schools: number;
    registeredUsers: number;
    students: number;
    dashboardAccounts: number;
  };
  schools: SchoolCount[];
};

type CountsState =
  | {
    kind: 'preview';
  }
  | {
    kind: 'loading';
  }
  | {
    kind: 'ready';
    data: FounderCounts;
  }
  | {
    kind: 'error';
    message: string;
  };

const unavailableMessage =
  'Feedback and problem reports are not connected yet.';

function formatCount(value: number) {
  return new Intl.NumberFormat('en-NG').format(value);
}

function metricValue(
  state: CountsState,
  readValue: (data: FounderCounts) => number,
) {
  if (state.kind === 'preview') {
    return 'Preview';
  }

  if (state.kind === 'loading') {
    return 'Loading';
  }

  if (state.kind === 'error') {
    return 'Unavailable';
  }

  return formatCount(readValue(state.data));
}

function useFounderCounts(previewMode: boolean): CountsState {
  const [state, setState] = useState<CountsState>(
    previewMode
      ? {
        kind: 'preview',
      }
      : {
        kind: 'loading',
      },
  );

  useEffect(() => {
    if (previewMode) {
      setState({
        kind: 'preview',
      });
      return;
    }

    let active = true;

    async function loadCounts() {
      try {
        const response = await fetch('/api/founder/counts', {
          cache: 'no-store',
        });
        const result = (await response.json()
          .catch(() => null)) as {
            totals?: FounderCounts['totals'];
            schools?: SchoolCount[];
            error?: {
              message?: string;
            };
          } | null;

        if (
          !response.ok
          || !result?.totals
          || !Array.isArray(result.schools)
        ) {
          throw new Error(
            result?.error?.message
            ?? 'We could not load school counts.',
          );
        }

        if (!active) {
          return;
        }

        setState({
          kind: 'ready',
          data: {
            totals: result.totals,
            schools: result.schools,
          },
        });
      } catch (error) {
        if (!active) {
          return;
        }

        setState({
          kind: 'error',
          message: error instanceof Error
            ? error.message
            : 'We could not load school counts.',
        });
      }
    }

    void loadCounts();

    return () => {
      active = false;
    };
  }, [previewMode]);

  return state;
}

function SchoolCountsSection({
  state,
}: {
  state: CountsState;
}) {
  let body: React.ReactNode;

  if (state.kind === 'error') {
    body = (
      <p
        className="p-6 text-sm text-[var(--color-muted)]"
        role="alert"
      >
        {state.message}
      </p>
    );
  } else if (state.kind === 'preview' || state.kind === 'loading') {
    body = (
      <p className="p-6 text-sm text-[var(--color-muted)]">
        {state.kind === 'preview'
          ? 'Preview mode does not load real school totals.'
          : 'Loading school-level totals...'}
      </p>
    );
  } else if (state.data.schools.length === 0) {
    body = (
      <p className="p-6 text-sm text-[var(--color-muted)]">
        No schools are configured yet.
      </p>
    );
  } else {
    body = (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead className="bg-[var(--color-surface)] text-[var(--color-muted)]">
            <tr>
              <th className="px-4 py-3 font-semibold">School</th>
              <th className="px-4 py-3 font-semibold">Registered users</th>
              <th className="px-4 py-3 font-semibold">Students</th>
              <th className="px-4 py-3 font-semibold">Dashboard accounts</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {state.data.schools.map((school) => {
              return (
                <tr
                  className="border-t border-[var(--color-border)]"
                  key={school.id}
                >
                  <td className="px-4 py-3 font-medium">
                    {school.name}
                  </td>
                  <td className="px-4 py-3">
                    {formatCount(school.registeredUsers)}
                  </td>
                  <td className="px-4 py-3">
                    {formatCount(school.students)}
                  </td>
                  <td className="px-4 py-3">
                    {formatCount(school.dashboardAccounts)}
                  </td>
                  <td className="px-4 py-3">
                    {school.isActive ? 'Active' : 'Inactive'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section aria-label="School counts" className="mt-8">
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="border-b border-[var(--color-border)] p-6">
          <h2 className="font-[var(--font-heading)] text-xl font-bold">
            School-level counts
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Registered users per school, without individual student details.
          </p>
        </div>
        {body}
      </div>
    </section>
  );
}

export function FounderOverview({
  previewMode,
}: PreviewProps) {
  const counts = useFounderCounts(previewMode);
  const metrics = [
    {
      label: 'Registered users',
      value: metricValue(
        counts,
        (data) => {
          return data.totals.registeredUsers;
        },
      ),
      note: 'School-level totals only',
      Icon: Users,
    },
    {
      label: 'Schools using Catlas',
      value: metricValue(
        counts,
        (data) => {
          return data.totals.schools;
        },
      ),
      note: 'Configured schools',
      Icon: School,
    },
    {
      label: 'Open feedback',
      value: 'Not connected',
      note: 'Awaiting connected records',
      Icon: MessageSquare,
    },
    {
      label: 'Reported problems',
      value: 'Not connected',
      note: 'Awaiting connected records',
      Icon: FileText,
    },
  ];

  return (
    <FounderPageLayout
      previewMode={previewMode}
      subtitle="Platform-wide activity and items that need your attention."
      title="Dashboard"
    >
      <section aria-label="Platform totals" className="mt-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map(({
            label, value, note, Icon,
          }) => (
            <article
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
              key={label}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[var(--color-muted)]">
                  {label}
                </span>
                <Icon
                  aria-hidden="true"
                  className="h-5 w-5 text-[var(--color-primary)]"
                />
              </div>
              <p className="mt-5 text-xl font-semibold">{value}</p>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                {note}
              </p>
            </article>
          ))}
        </div>
      </section>

      <SchoolCountsSection state={counts} />

      <section className="mt-8 grid gap-5 xl:grid-cols-2">
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h2 className="font-[var(--font-heading)] text-xl font-bold">
            Platform overview
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            {unavailableMessage}
          </p>
        </article>
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h2 className="font-[var(--font-heading)] text-xl font-bold">
            Founder tasks
          </h2>
          <ul className="mt-4 grid gap-3">
            <QuickLink href="/admin/founder/accounts" label="Manage dashboard accounts" />
            <QuickLink href="/admin/founder/schools" label="Review schools" />
            <QuickLink href="/admin/founder/feedback" label="Review feedback" />
            <QuickLink href="/admin/founder/reports" label="Review reported problems" />
            <QuickLink href="/admin/founder/audit-log" label="Open audit log" />
          </ul>
        </article>
      </section>
      {previewMode && (
        <p className="mt-6 text-sm text-[var(--color-muted)]">
          This is a layout preview. No real account or school totals are being
          loaded.
        </p>
      )}
    </FounderPageLayout>
  );
}

export function FounderSchoolsPage({
  previewMode,
}: PreviewProps) {
  const counts = useFounderCounts(previewMode);
  let body: React.ReactNode;

  if (counts.kind === 'error') {
    body = (
      <tr>
        <td
          className="px-4 py-8 text-center text-[var(--color-muted)]"
          colSpan={5}
        >
          {counts.message}
        </td>
      </tr>
    );
  } else if (
    counts.kind === 'ready'
    && counts.data.schools.length > 0
  ) {
    body = counts.data.schools.map((school) => {
      return (
        <tr
          className="border-t border-[var(--color-border)]"
          key={school.id}
        >
          <td className="px-4 py-3 font-medium">{school.name}</td>
          <td className="px-4 py-3">
            {formatCount(school.registeredUsers)}
          </td>
          <td className="px-4 py-3">
            {formatCount(school.students)}
          </td>
          <td className="px-4 py-3">
            {formatCount(school.dashboardAccounts)}
          </td>
          <td className="px-4 py-3">
            {school.isActive ? 'Active' : 'Inactive'}
          </td>
        </tr>
      );
    });
  } else {
    body = (
      <tr>
        <td
          className="px-4 py-8 text-center text-[var(--color-muted)]"
          colSpan={5}
        >
          {counts.kind === 'preview'
            ? 'Preview mode does not load real school totals.'
            : counts.kind === 'loading'
              ? 'Loading school-level totals...'
              : 'No schools are configured yet.'}
        </td>
      </tr>
    );
  }

  return (
    <FounderPageLayout
      previewMode={previewMode}
      subtitle="Schools and their registered user totals."
      title="Schools"
    >
      <section className="mt-8">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-[var(--font-heading)] text-xl font-bold">
              School directory
            </h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              Review registered-user counts for each school.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead className="bg-[var(--color-surface)] text-[var(--color-muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">School</th>
                <th className="px-4 py-3 font-semibold">Registered users</th>
                <th className="px-4 py-3 font-semibold">Students</th>
                <th className="px-4 py-3 font-semibold">Dashboard accounts</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {body}
            </tbody>
          </table>
        </div>
        <div className="mt-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <div className="flex items-center gap-3">
            <Building2
              aria-hidden="true"
              className="h-5 w-5 text-[var(--color-primary)]"
            />
            <h2 className="font-semibold">School structure</h2>
          </div>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Founder access is limited to school-level counts. Individual
            student details are available only to the scoped dashboards.
          </p>
        </div>
      </section>
    </FounderPageLayout>
  );
}

export function FounderFeedbackPage({
  previewMode,
}: PreviewProps) {
  return (
    <CollectionPage
      columns={['Submitted', 'School', 'Category', 'Status']}
      description="Feedback from the student app will appear here, including level correction requests."
      emptyMessage="No feedback records are available yet. The user feedback API is not connected."
      previewMode={previewMode}
      title="Feedback"
    />
  );
}

export function FounderProblemsPage({
  previewMode,
}: PreviewProps) {
  return (
    <CollectionPage
      columns={['Reported', 'School', 'Problem type', 'Location', 'Status']}
      description="Review app bug reports and route location reports to the relevant school."
      emptyMessage="No problem reports are available yet. The reports API is not connected."
      previewMode={previewMode}
      title="Reported problems"
    />
  );
}

export function FounderAuditLogPage({
  previewMode,
}: PreviewProps) {
  return (
    <CollectionPage
      columns={['Time', 'Actor', 'Action', 'Record', 'School']}
      description="Review platform actions and administrative changes across schools."
      emptyMessage="Audit entries will appear here when the audit log is connected."
      previewMode={previewMode}
      title="Audit log"
    />
  );
}

export function FounderNewsletterPage({
  previewMode,
}: PreviewProps) {
  return (
    <CollectionPage
      columns={['Email', 'Status', 'Subscribed', 'Confirmed']}
      description="View newsletter subscribers and their double opt-in status."
      emptyMessage="Newsletter subscribers will appear here when the subscriber data source is connected."
      previewMode={previewMode}
      title="Newsletter subscribers"
    />
  );
}

function CollectionPage({
  columns,
  description,
  emptyMessage,
  previewMode,
  title,
}: PreviewProps & {
  columns: string[];
  description: string;
  emptyMessage: string;
  title: string;
}) {
  return (
    <FounderPageLayout
      previewMode={previewMode}
      subtitle={description}
      title={title}
    >
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-[var(--font-heading)] text-xl font-bold">
            {title}
          </h2>
          <span className="text-sm text-[var(--color-muted)]">
            Data connection pending
          </span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead className="bg-[var(--color-surface)] text-[var(--color-muted)]">
              <tr>
                {columns.map((column) => (
                  <th className="px-4 py-3 font-semibold" key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  className="px-4 py-10 text-center text-[var(--color-muted)]"
                  colSpan={columns.length}
                >
                  {emptyMessage}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </FounderPageLayout>
  );
}

function QuickLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <li>
      <Link
        className="flex items-center justify-between rounded-lg border border-[var(--color-border)] px-4 py-3 text-sm font-medium hover:bg-[var(--color-bg)]"
        href={href}
      >
        {label}
        <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    </li>
  );
}
