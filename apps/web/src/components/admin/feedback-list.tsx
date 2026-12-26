'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  OptionMenuSelect,
} from '@/components/ui/option-menu-select';

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  MessageSquare,
} from 'lucide-react';
import {
  FounderPageLayout,
} from '@/components/admin/founder-page-layout';
import {
  RoleAdminPageLayout,
  type AdminRoleKey,
} from '@/components/admin/role-admin-shell';
import {
  formatLagosDateTime,
} from '@/lib/format-date';

type FeedbackItem = {
  id: string;
  message: string;
  status: string;
  studentName: string;
  studentLevel: number | null;
  schoolName: string;
  facultyName: string;
  departmentName: string;
  createdAt: string;
  updatedAt: string;
};

type FeedbackPanelProps = {
  canCorrectLevels: boolean;
  endpoint: string;
  previewMode: boolean;
};

const LEVELS = [
  100,
  200,
  300,
  400,
  500,
  600,
  700,
  800,
];

const fieldClass =
  'min-h-10 rounded-md border border-[var(--color-border)] ' +
  'bg-[var(--color-bg)] px-3 py-1.5 text-sm';
const buttonClass =
  'inline-flex min-h-10 items-center justify-center rounded-md ' +
  'bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white ' +
  'disabled:cursor-not-allowed disabled:opacity-60';
const cardClass =
  'rounded-xl border border-[var(--color-border)] ' +
  'bg-[var(--color-surface)] p-4';

function formatLevel(level: number | null): string {
  return level === null ? 'Not set' : `${level} level`;
}

function LevelCorrectionForm({
  feedbackId,
  currentLevel,
  onSaved,
}: {
  feedbackId: string;
  currentLevel: number | null;
  onSaved: (level: number) => void;
}) {
  const [level, setLevel] = useState(currentLevel ?? 100);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    setLevel(currentLevel ?? 100);
  }, [currentLevel]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);

    try {
      const response = await fetch(`/api/founder/feedback/${feedbackId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          level,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as {
          level?: number;
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message
          ?? 'We could not correct the student level.',
        );
        return;
      }

      const savedLevel = result?.level ?? level;

      onSaved(savedLevel);
      setSuccessMessage('Student level corrected.');
    } catch {
      setErrorMessage('We could not reach the server. Try again shortly.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ValidatedForm
      className="mt-4 grid gap-3 border-t border-[var(--color-border)] pt-4"
      onSubmit={(event) => void handleSubmit(event)}
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1.5 text-xs font-semibold">
          Correct level
          <OptionMenuSelect
            className={fieldClass}
            disabled={isSaving}
            onChange={(event) => setLevel(Number(event.target.value))}
            value={level}
          >
            {LEVELS.map((option) => (
              <option key={option} value={option}>
                {option} level
              </option>
            ))}
          </OptionMenuSelect>
        </label>
        <button
          className={buttonClass}
          disabled={isSaving}
          type="submit"
        >
          {isSaving ? 'Saving...' : 'Save level'}
        </button>
      </div>
      {errorMessage ? (
        <p className="text-sm text-[var(--color-error-text)]" role="alert">
          {errorMessage}
        </p>
      ) : null}
      {successMessage ? (
        <p className="text-sm text-[var(--color-success-text)]" role="status">
          {successMessage}
        </p>
      ) : null}
    </ValidatedForm>
  );
}

function FeedbackPanel({
  canCorrectLevels,
  endpoint,
  previewMode,
}: FeedbackPanelProps) {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [loadError, setLoadError] = useState('');

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');

    try {
      const response = await fetch(endpoint, {
        cache: 'no-store',
      });
      const result = (await response.json()
        .catch(() => null)) as {
          feedback?: FeedbackItem[];
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setLoadError(
          result?.error?.message ?? 'We could not load feedback.',
        );
        return;
      }

      setItems(result?.feedback ?? []);
    } catch {
      setLoadError('Feedback is unavailable right now.');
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

  function handleLevelSaved(id: string, level: number) {
    setItems((current) => {
      return current.map((item) => {
        if (item.id !== id) {
          return item;
        }

        return {
          ...item,
          studentLevel: level,
        };
      });
    });
  }

  if (previewMode) {
    return (
      <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
        Feedback is not loaded in dashboard preview mode.
      </p>
    );
  }

  return (
    <section aria-labelledby="feedback-list-heading" className="mt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            className="font-[var(--font-heading)] text-xl font-bold"
            id="feedback-list-heading"
          >
            Student feedback
          </h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Feedback messages sent from the student app.
          </p>
        </div>
        <span className="text-sm text-[var(--color-muted)]">
          {isLoading ? 'Loading...' : `${items.length} received`}
        </span>
      </div>

      {loadError ? (
        <p
          className="rounded-xl border border-[var(--color-border)] p-5 text-sm text-[var(--color-error-text)]"
          role="alert"
        >
          {loadError}
        </p>
      ) : isLoading ? (
        <p className="rounded-xl border border-[var(--color-border)] p-5 text-sm text-[var(--color-muted)]">
          Loading feedback...
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-[var(--color-border)] p-5 text-sm text-[var(--color-muted)]">
          No feedback has been sent yet.
        </p>
      ) : (
        <ul className="grid gap-4">
          {items.map((item) => {
            return (
              <li className={cardClass} key={item.id}>
                <div className="flex items-start gap-3">
                  <MessageSquare
                    aria-hidden="true"
                    className="mt-1 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-[var(--font-heading)] text-lg font-bold">
                        {item.studentName}
                      </h3>
                      <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-xs font-semibold">
                        {formatLevel(item.studentLevel)}
                      </span>
                      <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-xs font-semibold uppercase">
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">
                      {[
                        item.schoolName,
                        item.facultyName,
                        item.departmentName,
                      ]
                        .filter(Boolean)
                        .join(' Â· ')}
                      {' Â· '}
                      {formatLagosDateTime(item.createdAt)}
                    </p>
                    <p className="mt-3 whitespace-pre-line text-sm">
                      {item.message}
                    </p>
                    {canCorrectLevels ? (
                      <LevelCorrectionForm
                        currentLevel={item.studentLevel}
                        feedbackId={item.id}
                        onSaved={(level) => {
                          return handleLevelSaved(item.id, level);
                        }}
                      />
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function feedbackSubtitle(role: AdminRoleKey): string {
  if (role === 'school') {
    return 'Feedback from students across your school.';
  }

  if (role === 'faculty') {
    return 'Feedback from students in your faculty.';
  }

  return 'Feedback from students in your department.';
}

export function FeedbackList({
  previewMode = false,
  role,
}: {
  previewMode?: boolean;
  role: AdminRoleKey;
}) {
  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role={role}
      subtitle={feedbackSubtitle(role)}
      title="Feedback"
    >
      <FeedbackPanel
        canCorrectLevels={false}
        endpoint="/api/admin/feedback"
        previewMode={previewMode}
      />
    </RoleAdminPageLayout>
  );
}

export function FounderFeedbackList({
  previewMode,
}: {
  previewMode: boolean;
}) {
  return (
    <FounderPageLayout
      previewMode={previewMode}
      subtitle="Feedback from students across all schools, including level corrections."
      title="Feedback"
    >
      <FeedbackPanel
        canCorrectLevels
        endpoint="/api/founder/feedback"
        previewMode={previewMode}
      />
    </FounderPageLayout>
  );
}
