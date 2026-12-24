'use client';

import {
  useCallback,
  useEffect,
  useState,
} from 'react';
import {
  Flag,
  MapPin,
} from 'lucide-react';
import {
  FounderPageLayout,
} from '@/components/admin/founder-page-layout';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';
import {
  formatLagosDateTime,
} from '@/lib/format-date';

type ReportItem = {
  id: string;
  locationId: string;
  locationName: string;
  type: string;
  typeLabel: string;
  note: string;
  status: 'open' | 'resolved';
  reporterName: string;
  reporterLevel: number | null;
  schoolName: string;
  createdAt: string;
  updatedAt: string;
};

const cardClass =
  'rounded-xl border border-[var(--color-border)] ' +
  'bg-[var(--color-surface)] p-4';

function formatLevel(level: number | null): string {
  return level ? `${level} Level` : 'Level not set';
}

function ReportPanel({
  canUpdate,
  endpoint,
  previewMode,
}: {
  canUpdate: boolean;
  endpoint: string;
  previewMode: boolean;
}) {
  const [items, setItems] = useState<ReportItem[]>([]);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');

    try {
      const response = await fetch(endpoint, {
        cache: 'no-store',
      });
      const result = (await response.json()
        .catch(() => null)) as {
          reports?: ReportItem[];
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setLoadError(
          result?.error?.message ?? 'We could not load reports.',
        );
        return;
      }

      setItems(result?.reports ?? []);
    } catch {
      setLoadError('Reports are unavailable right now.');
    } finally {
      setIsLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    void loadItems();
  }, [
    loadItems,
    previewMode,
  ]);

  async function toggleStatus(item: ReportItem) {
    if (!canUpdate || updatingId) {
      return;
    }

    const nextStatus = item.status === 'open' ? 'resolved' : 'open';

    setActionError('');
    setUpdatingId(item.id);

    try {
      const response = await fetch(`/api/admin/reports/${item.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: nextStatus,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as {
          report?: ReportItem;
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok || !result?.report) {
        setActionError(
          result?.error?.message ?? 'We could not update the report.',
        );
        return;
      }

      const saved = result.report;

      setItems((current) => {
        return current.map((draft) => {
          return draft.id === saved.id ? saved : draft;
        });
      });
    } catch {
      setActionError('We could not reach the server. Try again shortly.');
    } finally {
      setUpdatingId(null);
    }
  }

  if (previewMode) {
    return (
      <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
        Reports are not loaded in dashboard preview mode.
      </p>
    );
  }

  return (
    <section aria-labelledby="report-list-heading" className="mt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            className="font-[var(--font-heading)] text-xl font-bold"
            id="report-list-heading"
          >
            Reported problems
          </h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Problems reported by students from the campus app.
          </p>
        </div>
        <span className="text-sm text-[var(--color-muted)]">
          {isLoading ? 'Loading...' : `${items.length} received`}
        </span>
      </div>

      {actionError ? (
        <p
          className="mb-4 rounded-xl border border-[var(--color-border)] p-4 text-sm text-[var(--color-error-text)]"
          role="alert"
        >
          {actionError}
        </p>
      ) : null}

      {loadError ? (
        <p
          className="rounded-xl border border-[var(--color-border)] p-5 text-sm text-[var(--color-error-text)]"
          role="alert"
        >
          {loadError}
        </p>
      ) : isLoading ? (
        <p className="rounded-xl border border-[var(--color-border)] p-5 text-sm text-[var(--color-muted)]">
          Loading reports...
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-[var(--color-border)] p-5 text-sm text-[var(--color-muted)]">
          No problems have been reported yet.
        </p>
      ) : (
        <ul className="grid gap-4">
          {items.map((item) => {
            return (
              <li className={cardClass} key={item.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <Flag
                      aria-hidden="true"
                      className="mt-1 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-[var(--font-heading)] text-lg font-bold">
                          {item.locationName}
                        </h3>
                        <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-xs font-semibold uppercase">
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-muted)]">
                        <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>{item.typeLabel}</span>
                        {item.schoolName ? (
                          <span>· {item.schoolName}</span>
                        ) : null}
                        <span>· {formatLagosDateTime(item.createdAt)}</span>
                      </p>
                      {item.note ? (
                        <p className="mt-2 whitespace-pre-line text-sm">
                          {item.note}
                        </p>
                      ) : null}
                      <p className="mt-2 text-xs text-[var(--color-muted)]">
                        {item.reporterName} · {formatLevel(item.reporterLevel)}
                      </p>
                    </div>
                  </div>
                  {canUpdate ? (
                    <button
                      className="inline-flex min-h-9 items-center justify-center rounded-md border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--color-bg)] disabled:cursor-not-allowed disabled:opacity-60"
                      disabled={updatingId === item.id}
                      onClick={() => void toggleStatus(item)}
                      type="button"
                    >
                      {updatingId === item.id
                        ? 'Saving...'
                        : item.status === 'open'
                          ? 'Mark resolved'
                          : 'Reopen report'}
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function SchoolReportsList({
  previewMode = false,
}: {
  previewMode?: boolean;
}) {
  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="school"
      subtitle="Problems reported by students for your school's campus places."
      title="Location reports"
    >
      <ReportPanel
        canUpdate
        endpoint="/api/admin/reports"
        previewMode={previewMode}
      />
    </RoleAdminPageLayout>
  );
}

export function FounderReportsList({
  previewMode,
}: {
  previewMode: boolean;
}) {
  return (
    <FounderPageLayout
      previewMode={previewMode}
      subtitle="Review app bug reports and campus place reports across schools."
      title="Reported problems"
    >
      <ReportPanel
        canUpdate={false}
        endpoint="/api/founder/reports"
        previewMode={previewMode}
      />
    </FounderPageLayout>
  );
}
