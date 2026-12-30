'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';

type SessionItem = {
  name: string;
  semesterOneStartsOn: string;
  semesterOneEndsOn: string;
  semesterTwoStartsOn: string;
  semesterTwoEndsOn: string;
  nextStartsOn: string;
  status: string;
};

const fieldClass =
  'min-h-11 w-full rounded-md border border-[var(--color-border)] ' +
  'bg-[var(--color-bg)] px-3 py-2 text-sm';
const labelClass = 'grid gap-2 text-sm font-semibold';
const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-md ' +
  'bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

export function SessionDatesManager({
  previewMode = false,
}: {
  previewMode?: boolean;
}) {
  const [name, setName] = useState('');
  const [semesterOneStartsOn, setSemesterOneStartsOn] = useState('');
  const [semesterOneEndsOn, setSemesterOneEndsOn] = useState('');
  const [semesterTwoStartsOn, setSemesterTwoStartsOn] = useState('');
  const [semesterTwoEndsOn, setSemesterTwoEndsOn] = useState('');
  const [nextStartsOn, setNextStartsOn] = useState('');
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (previewMode) {
      return;
    }

    let active = true;

    async function loadSession() {
      try {
        const response = await fetch('/api/admin/session', {
          cache: 'no-store',
        });
        const result = (await response.json()
          .catch(() => null)) as {
            session?: SessionItem | null;
            error?: {
              message?: string;
            };
          } | null;

        if (!active) {
          return;
        }

        if (!response.ok) {
          setLoadError(
            result?.error?.message ?? 'We could not load session dates.',
          );
          return;
        }

        if (result?.session) {
          setName(result.session.name);
          setSemesterOneStartsOn(
            result.session.semesterOneStartsOn ?? '',
          );
          setSemesterOneEndsOn(result.session.semesterOneEndsOn ?? '');
          setSemesterTwoStartsOn(
            result.session.semesterTwoStartsOn ?? '',
          );
          setSemesterTwoEndsOn(result.session.semesterTwoEndsOn ?? '');
          setNextStartsOn(result.session.nextStartsOn);
        }
      } catch {
        if (active) {
          setLoadError('Session dates are unavailable right now.');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadSession();

    return () => {
      active = false;
    };
  }, [
    previewMode,
  ]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');
    setIsSaving(true);

    try {
      const response = await fetch('/api/admin/session', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          semesterOneStartsOn,
          semesterOneEndsOn,
          semesterTwoStartsOn,
          semesterTwoEndsOn,
          nextStartsOn,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as {
          session?: SessionItem;
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok || !result?.session) {
        setFormError(
          result?.error?.message ?? 'We could not save session dates.',
        );
        return;
      }

      setName(result.session.name);
      setSemesterOneStartsOn(result.session.semesterOneStartsOn);
      setSemesterOneEndsOn(result.session.semesterOneEndsOn);
      setSemesterTwoStartsOn(result.session.semesterTwoStartsOn);
      setSemesterTwoEndsOn(result.session.semesterTwoEndsOn);
      setNextStartsOn(result.session.nextStartsOn);
      setSuccessMessage('Session dates saved.');
    } catch {
      setFormError('We could not reach the server. Try again shortly.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="school"
      subtitle="Enter start and end dates for both semesters."
      title="Session dates"
    >
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          Session dates are not loaded in dashboard preview mode.
        </p>
      ) : (
        <section className="mt-6 max-w-xl rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          {isLoading ? (
            <p className="text-sm text-[var(--color-muted)]">
              Loading session dates...
            </p>
          ) : (
            <ValidatedForm
              className="grid gap-4"
              onSubmit={(event) => void handleSubmit(event)}
            >
              <label className={labelClass} htmlFor="session-name">
                Session name
                <input
                  className={fieldClass}
                  id="session-name"
                  maxLength={120}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="2026/2027 session"
                  value={name}
                />
              </label>
              <h2 className="text-base font-semibold">
                First semester
              </h2>
              <label className={labelClass} htmlFor="semester-one-starts-on">
                Starts on
                <input
                  className={fieldClass}
                  id="semester-one-starts-on"
                  onChange={(event) => {
                    setSemesterOneStartsOn(event.target.value);
                  }}
                  required
                  type="date"
                  value={semesterOneStartsOn}
                />
              </label>
              <label className={labelClass} htmlFor="semester-one-ends-on">
                Ends on
                <input
                  className={fieldClass}
                  id="semester-one-ends-on"
                  onChange={(event) => {
                    setSemesterOneEndsOn(event.target.value);
                  }}
                  required
                  type="date"
                  value={semesterOneEndsOn}
                />
              </label>
              <h2 className="mt-2 text-base font-semibold">
                Second semester
              </h2>
              <label className={labelClass} htmlFor="semester-two-starts-on">
                Starts on
                <input
                  className={fieldClass}
                  id="semester-two-starts-on"
                  onChange={(event) => {
                    setSemesterTwoStartsOn(event.target.value);
                  }}
                  required
                  type="date"
                  value={semesterTwoStartsOn}
                />
              </label>
              <label className={labelClass} htmlFor="semester-two-ends-on">
                Ends on
                <input
                  className={fieldClass}
                  id="semester-two-ends-on"
                  onChange={(event) => {
                    setSemesterTwoEndsOn(event.target.value);
                  }}
                  required
                  type="date"
                  value={semesterTwoEndsOn}
                />
              </label>
              <label className={labelClass} htmlFor="session-next-starts">
                Next session starts on
                <input
                  className={fieldClass}
                  id="session-next-starts"
                  onChange={(event) => setNextStartsOn(event.target.value)}
                  required
                  type="date"
                  value={nextStartsOn}
                />
                <span className="text-xs font-normal text-[var(--color-muted)]">
                  The session ends on the second semester end date.
                </span>
              </label>
              {loadError ? (
                <p
                  className="text-sm text-[var(--color-error-text)]"
                  role="alert"
                >
                  {loadError}
                </p>
              ) : null}
              {formError ? (
                <p
                  className="text-sm text-[var(--color-error-text)]"
                  role="alert"
                >
                  {formError}
                </p>
              ) : null}
              {successMessage ? (
                <p
                  className="text-sm text-[var(--color-success-text)]"
                  role="status"
                >
                  {successMessage}
                </p>
              ) : null}
              <button
                className={primaryButtonClass}
                disabled={isSaving}
                type="submit"
              >
                {isSaving ? 'Saving...' : 'Save session dates'}
              </button>
            </ValidatedForm>
          )}
        </section>
      )}
    </RoleAdminPageLayout>
  );
}
