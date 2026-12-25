'use client';

import {
  useCallback, useEffect, useState,
} from 'react';
import {
  FounderPageLayout,
} from '@/components/admin/founder-page-layout';

type SubscriberStatus = 'pending' | 'confirmed' | 'unsubscribed';

type SubscriberItem = {
  id: string;
  email: string;
  status: SubscriberStatus;
  subscribedAt: string;
  confirmedAt: string | null;
  unsubscribedAt: string | null;
};

type SubscriberCounts = {
  total: number;
  confirmed: number;
  pending: number;
  unsubscribed: number;
};

function formatDate(value: string | null) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

export function NewsletterSubscribers({
  previewMode,
}: {
  previewMode: boolean;
}) {
  const [items, setItems] = useState<SubscriberItem[]>([]);
  const [counts, setCounts] = useState<SubscriberCounts>({
    total: 0,
    confirmed: 0,
    pending: 0,
    unsubscribed: 0,
  });
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [errorMessage, setErrorMessage] = useState('');

  const loadSubscribers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/founder/newsletter', {
        cache: 'no-store',
      });
      const result = (await response.json()
        .catch(() => null)) as {
          counts?: SubscriberCounts;
          items?: SubscriberItem[];
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message
          ?? 'We could not load newsletter subscribers.',
        );
        return;
      }

      setCounts(result?.counts ?? {
        total: 0,
        confirmed: 0,
        pending: 0,
        unsubscribed: 0,
      });
      setItems(result?.items ?? []);
    } catch {
      setErrorMessage('We could not load newsletter subscribers.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    void loadSubscribers();
  }, [loadSubscribers, previewMode]);

  return (
    <FounderPageLayout
      previewMode={previewMode}
      subtitle="View newsletter subscribers and their double opt-in status."
      title="Newsletter subscribers"
    >
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          Newsletter subscribers are not loaded in dashboard preview mode.
        </p>
      ) : (
        <>
          <section
            aria-label="Subscriber counts"
            className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {[
              {
                label: 'Total subscribers',
                value: counts.total,
              },
              {
                label: 'Confirmed',
                value: counts.confirmed,
              },
              {
                label: 'Pending confirmation',
                value: counts.pending,
              },
              {
                label: 'Unsubscribed',
                value: counts.unsubscribed,
              },
            ].map((card) => {
              return (
                <div
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
                  key={card.label}
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                    {card.label}
                  </p>
                  <p className="mt-2 font-[var(--font-heading)] text-3xl font-bold">
                    {new Intl.NumberFormat('en-NG').format(card.value)}
                  </p>
                </div>
              );
            })}
          </section>

          {errorMessage ? (
            <p
              className="mt-6 rounded-lg border border-[var(--color-border)] p-4 text-sm text-[var(--color-error-text)]"
              role="alert"
            >
              {errorMessage}
            </p>
          ) : null}

          <section className="mt-8">
            <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="bg-[var(--color-surface)] text-[var(--color-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Subscribed</th>
                    <th className="px-4 py-3 font-semibold">Confirmed</th>
                    <th className="px-4 py-3 font-semibold">Unsubscribed</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td
                        className="px-4 py-8 text-center text-[var(--color-muted)]"
                        colSpan={5}
                      >
                        Loading newsletter subscribers...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td
                        className="px-4 py-8 text-center text-[var(--color-muted)]"
                        colSpan={5}
                      >
                        No newsletter subscribers yet.
                      </td>
                    </tr>
                  ) : items.map((item) => {
                    return (
                      <tr
                        className="border-t border-[var(--color-border)]"
                        key={item.id}
                      >
                        <td className="px-4 py-3 font-medium">
                          {item.email}
                        </td>
                        <td className="px-4 py-3 capitalize">
                          {item.status}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {formatDate(item.subscribedAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {formatDate(item.confirmedAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {formatDate(item.unsubscribedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </FounderPageLayout>
  );
}
