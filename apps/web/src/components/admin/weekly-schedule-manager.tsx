'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  CalendarDays,
  Clock3,
  Download,
  MapPin,
  Upload,
} from 'lucide-react';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';
import {
  WEEKDAY_NAMES,
  type WeeklyScheduleEntry,
} from '@/lib/weekly-schedule';

const fieldClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 ' +
  'rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold ' +
  'text-white disabled:cursor-not-allowed disabled:opacity-60';
const cardClass =
  'rounded-xl border border-[var(--color-border)] ' +
  'bg-[var(--color-surface)] p-5';

type ScheduleResponse = {
  entries?: WeeklyScheduleEntry[];
  updatedAt?: string | null;
  error?: {
    message?: string;
  };
};

function formatUpdatedAt(value: string | null): string {
  if (!value) {
    return '';
  }

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function WeeklyScheduleManager({
  previewMode = false,
}: {
  previewMode?: boolean;
}) {
  const [entries, setEntries] = useState<WeeklyScheduleEntry[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (previewMode) {
      return;
    }

    async function loadSchedule() {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const response = await fetch('/api/admin/weekly-schedule', {
          cache: 'no-store',
        });
        const result = await response.json() as ScheduleResponse;

        if (!response.ok) {
          setErrorMessage(
            result.error?.message
              ?? 'We could not load the weekly schedule.',
          );
          return;
        }

        setEntries(result.entries ?? []);
        setUpdatedAt(result.updatedAt ?? null);
      } catch {
        setErrorMessage('Weekly schedules are unavailable right now.');
      } finally {
        setIsLoading(false);
      }
    }

    void loadSchedule();
  }, [
    previewMode,
  ]);

  async function handleUpload() {
    if (!file) {
      setErrorMessage('Choose a CSV schedule file first.');
      return;
    }

    setErrorMessage('');
    setSuccessMessage('');
    setIsUploading(true);
    const formData = new FormData();
    formData.set('file', file);

    try {
      const response = await fetch('/api/admin/weekly-schedule', {
        method: 'POST',
        body: formData,
      });
      const result = await response.json() as ScheduleResponse & {
        details?: string[];
      };

      if (!response.ok) {
        const details = result.details?.join(' ');
        setErrorMessage([
          result.error?.message
            ?? 'We could not save the weekly schedule.',
          details,
        ].filter(Boolean).join(' '));
        return;
      }

      setEntries(result.entries ?? []);
      setUpdatedAt(result.updatedAt ?? null);
      setFile(null);
      setSuccessMessage(
        'Weekly schedule uploaded. Students will see it on their classroom page.',
      );
    } catch {
      setErrorMessage('We could not reach the server. Try again shortly.');
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="governor"
      subtitle="Upload the recurring weekly timetable for your department and level."
      title="Weekly timetable"
    >
      {previewMode ? (
        <p className={`${cardClass} mt-8 text-sm text-[var(--color-muted)]`}>
          Weekly timetable uploads are not available in dashboard preview mode.
        </p>
      ) : (
        <div className="mt-8 grid gap-6">
          <section className={cardClass}>
            <div className="flex items-start gap-3">
              <CalendarDays
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]"
              />
              <div>
                <h2 className="font-semibold">Upload weekly schedule</h2>
                <p className="mt-2 text-sm text-[var(--color-muted)]">
                  Schedule entries repeat every week until you upload a
                  replacement. Individual impromptu class posts remain
                  available under Class updates.
                </p>
                <p className="mt-2 text-sm text-[var(--color-muted)]">
                  Uploading replaces the full timetable for your class.
                  Invalid CSV rows prevent the upload from being saved.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
                download
                href="/api/admin/weekly-schedule/template"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                Download CSV template
              </a>
              <label className={fieldClass}>
                <Upload aria-hidden="true" className="h-4 w-4" />
                Choose CSV file
                <input
                  accept=".csv,text/csv"
                  className="sr-only"
                  disabled={isUploading}
                  onChange={(event) => {
                    setFile(event.target.files?.[0] ?? null);
                    setErrorMessage('');
                    setSuccessMessage('');
                    event.currentTarget.value = '';
                  }}
                  type="file"
                />
              </label>
              <button
                className={fieldClass}
                disabled={!file || isUploading}
                onClick={() => void handleUpload()}
                type="button"
              >
                {isUploading ? 'Uploading...' : 'Upload schedule'}
              </button>
            </div>

            {file ? (
              <p className="mt-3 text-sm text-[var(--color-muted)]">
                Selected file: {file.name}
              </p>
            ) : null}
            {errorMessage ? (
              <p className="mt-3 text-sm text-[var(--color-error-text)]" role="alert">
                {errorMessage}
              </p>
            ) : null}
            {successMessage ? (
              <p className="mt-3 text-sm text-[var(--color-success-text)]" role="status">
                {successMessage}
              </p>
            ) : null}
          </section>

          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Current weekly timetable</h2>
              {updatedAt ? (
                <p className="text-xs text-[var(--color-muted)]">
                  Updated {formatUpdatedAt(updatedAt)}
                </p>
              ) : null}
            </div>
            {isLoading ? (
              <p className="mt-4 text-sm text-[var(--color-muted)]">
                Loading timetable...
              </p>
            ) : errorMessage && entries.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--color-muted)]">
                The current timetable could not be loaded.
              </p>
            ) : entries.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--color-muted)]">
                No weekly timetable has been uploaded yet.
              </p>
            ) : (
              <div className="mt-4 grid gap-4">
                {WEEKDAY_NAMES.map((day, index) => {
                  const dayEntries = entries.filter((entry) => {
                    return entry.dayOfWeek === index + 1;
                  });

                  if (dayEntries.length === 0) {
                    return null;
                  }

                  return (
                    <section
                      aria-label={day}
                      className="grid gap-2"
                      key={day}
                    >
                      <h3 className="text-sm font-semibold">{day}</h3>
                      {dayEntries.map((entry, entryIndex) => (
                        <article
                          className="rounded-lg border border-[var(--color-border)] p-3"
                          key={`${entry.dayOfWeek}-${entry.startTime}-${entry.courseCode}-${entryIndex}`}
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <strong className="text-sm">
                              {entry.courseCode} · {entry.courseTitle}
                            </strong>
                            <span className="inline-flex items-center gap-1 text-xs text-[var(--color-muted)]">
                              <Clock3 aria-hidden="true" className="h-3.5 w-3.5" />
                              {entry.startTime}
                              {entry.endTime ? `–${entry.endTime}` : ''}
                            </span>
                          </div>
                          <p className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--color-muted)]">
                            <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
                            {entry.venue}
                          </p>
                          {entry.notes ? (
                            <p className="mt-2 text-xs text-[var(--color-muted)]">
                              {entry.notes}
                            </p>
                          ) : null}
                        </article>
                      ))}
                    </section>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </RoleAdminPageLayout>
  );
}
