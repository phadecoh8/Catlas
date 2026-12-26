'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  Check,
  Upload,
  X,
} from 'lucide-react';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';

type EnrollmentStatus = 'pending' | 'accepted' | 'declined';

type EnrollmentItem = {
  id: string;
  name: string;
  matricNo: string;
  jambRegNo: string;
  phone: string;
  level: number | null;
  faculty: string;
  department: string;
  status: EnrollmentStatus;
  createdAt: string;
  reviewedAt: string | null;
};

type EnrollmentCounts = {
  pending: number;
  accepted: number;
  declined: number;
};

const STATUS_TABS: Array<{
  value: EnrollmentStatus;
  label: string;
}> = [
  {
    value: 'pending',
    label: 'Pending',
  },
  {
    value: 'accepted',
    label: 'Accepted',
  },
  {
    value: 'declined',
    label: 'Declined',
  },
];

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

export function EnrollmentReview({
  previewMode,
}: {
  previewMode: boolean;
}) {
  const [status, setStatus] = useState<EnrollmentStatus>('pending');
  const [items, setItems] = useState<EnrollmentItem[]>([]);
  const [counts, setCounts] = useState<EnrollmentCounts>({
    pending: 0,
    accepted: 0,
    declined: 0,
  });
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [errorMessage, setErrorMessage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploadMessage, setUploadMessage] = useState('');
  const [uploadDetails, setUploadDetails] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [reviewingId, setReviewingId] = useState('');

  const loadEnrollment = useCallback(async (
    nextStatus: EnrollmentStatus,
  ) => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await fetch(
        `/api/admin/enrollment?status=${nextStatus}`,
        {
          cache: 'no-store',
        },
      );
      const result = (await response.json()
        .catch(() => null)) as {
          counts?: EnrollmentCounts;
          items?: EnrollmentItem[];
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message ?? 'We could not load enrollment records.',
        );
        return;
      }

      setCounts(result?.counts ?? {
        pending: 0,
        accepted: 0,
        declined: 0,
      });
      setItems(result?.items ?? []);
    } catch {
      setErrorMessage('We could not load enrollment records.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    void loadEnrollment(status);
  }, [loadEnrollment, previewMode, status]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.currentTarget.files?.[0] ?? null;
    setFile(nextFile);
    setUploadMessage('');
    setUploadDetails([]);
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!file) {
      setUploadMessage('Choose a CSV file first.');
      return;
    }

    setIsUploading(true);
    setUploadMessage('');
    setUploadDetails([]);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('/api/admin/enrollment/upload', {
        method: 'POST',
        body: formData,
      });
      const result = (await response.json()
        .catch(() => null)) as {
          parsed?: number;
          inserted?: number;
          duplicates?: number;
          autoAccepted?: number;
          warning?: string;
          details?: string[];
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setUploadMessage(
          result?.error?.message ?? 'We could not upload the student list.',
        );
        setUploadDetails(result?.details ?? []);
        return;
      }

      const summary = [
        `Read ${result?.parsed ?? 0} rows`,
        `added ${result?.inserted ?? 0}`,
        `skipped ${result?.duplicates ?? 0} duplicates`,
        `auto-accepted ${result?.autoAccepted ?? 0} matching students.`,
      ].join(', ');

      setUploadMessage(
        result?.warning ? `${summary} ${result.warning}` : summary,
      );
      setFile(null);
      setStatus('pending');
      await loadEnrollment('pending');
    } catch {
      setUploadMessage('We could not upload the student list.');
    } finally {
      setIsUploading(false);
    }
  }

  async function reviewEnrollment(
    studentId: string,
    nextStatus: 'accepted' | 'declined',
  ) {
    setReviewingId(studentId);
    setErrorMessage('');

    try {
      const response = await fetch('/api/admin/enrollment', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          studentId,
          status: nextStatus,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as {
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message
          ?? 'We could not save the enrollment decision.',
        );
        return;
      }

      await loadEnrollment(status);
    } catch {
      setErrorMessage('We could not save the enrollment decision.');
    } finally {
      setReviewingId('');
    }
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="school"
      subtitle="Upload your student list and review student enrollment requests."
      title="Enrollment review"
    >
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          Enrollment review is not loaded in dashboard preview mode.
        </p>
      ) : (
        <>
          <section className="mt-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <Upload
                aria-hidden="true"
                className="h-5 w-5 text-[var(--color-primary)]"
              />
              <h2 className="font-[var(--font-heading)] text-xl font-bold">
                Upload student list
              </h2>
            </div>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              CSV columns: faculty, department, level, surname, first_name.
              Optional columns: email, jamb_reg_no, matric_no. Matching email,
              JAMB number, matric number or full name and scope auto-accepts
              pending students and new signups.
            </p>
            <ValidatedForm
              className="mt-4 flex flex-wrap items-end gap-3"
              onSubmit={handleUpload}
            >
              <label className="grid flex-1 gap-2 text-sm font-medium">
                Student list CSV
                <input
                  accept=".csv,text/csv"
                  className="block w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm text-[var(--color-muted)] file:mr-3 file:rounded-md file:border-0 file:bg-[var(--color-surface)] file:px-3 file:py-2 file:font-semibold file:text-[var(--color-text)]"
                  onChange={handleFileChange}
                  type="file"
                />
              </label>
              <button
                className="min-h-11 rounded-md bg-[var(--color-primary)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                disabled={isUploading}
                type="submit"
              >
                {isUploading ? 'Uploading...' : 'Upload list'}
              </button>
            </ValidatedForm>
            {uploadMessage ? (
              <div
                className="mt-4 rounded-lg border border-[var(--color-border)] p-4 text-sm"
                role="status"
              >
                <p>{uploadMessage}</p>
                {uploadDetails.length > 0 ? (
                  <ul className="mt-2 grid gap-1 text-[var(--color-error-text)]">
                    {uploadDetails.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="mt-8">
            <div className="flex flex-wrap items-center gap-2">
              {STATUS_TABS.map((tab) => {
                const count = counts[tab.value];

                return (
                  <button
                    className={`min-h-10 rounded-md border px-4 py-2 text-sm font-semibold ${
                      status === tab.value
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                        : 'border-[var(--color-border)] hover:bg-[var(--color-surface)]'
                    }`}
                    key={tab.value}
                    onClick={() => setStatus(tab.value)}
                    type="button"
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>

            {errorMessage ? (
              <p
                className="mt-4 rounded-lg border border-[var(--color-border)] p-4 text-sm text-[var(--color-error-text)]"
                role="alert"
              >
                {errorMessage}
              </p>
            ) : null}

            <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--color-border)]">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead className="bg-[var(--color-surface)] text-[var(--color-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">
                      Matric / JAMB
                    </th>
                    <th className="px-4 py-3 font-semibold">Scope</th>
                    <th className="px-4 py-3 font-semibold">Registered</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td
                        className="px-4 py-8 text-center text-[var(--color-muted)]"
                        colSpan={5}
                      >
                        Loading enrollment records...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td
                        className="px-4 py-8 text-center text-[var(--color-muted)]"
                        colSpan={5}
                      >
                        No {status} student enrollments found.
                      </td>
                    </tr>
                  ) : items.map((item) => (
                    <tr
                      className="border-t border-[var(--color-border)]"
                      key={item.id}
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold">{item.name || '-'}</p>
                        <p className="text-xs text-[var(--color-muted)]">
                          {item.phone || 'No phone'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p>{item.matricNo || '-'}</p>
                        <p className="text-xs text-[var(--color-muted)]">
                          {item.jambRegNo || 'No JAMB number'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p>{item.department || '-'}</p>
                        <p className="text-xs text-[var(--color-muted)]">
                          {[
                            item.faculty,
                            item.level ? `${item.level} level` : '',
                          ]
                            .filter(Boolean)
                            .join(' / ') || '-'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <p>{formatDate(item.createdAt)}</p>
                        {item.reviewedAt ? (
                          <p className="text-xs text-[var(--color-muted)]">
                            Reviewed {formatDate(item.reviewedAt)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {item.status !== 'accepted' ? (
                            <button
                              className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[var(--color-border)] px-3 text-xs font-semibold hover:border-[var(--color-primary)] disabled:opacity-60"
                              disabled={reviewingId === item.id}
                              onClick={() => {
                                void reviewEnrollment(item.id, 'accepted');
                              }}
                              type="button"
                            >
                              <Check
                                aria-hidden="true"
                                className="h-4 w-4"
                              />
                              Accept
                            </button>
                          ) : null}
                          {item.status !== 'declined' ? (
                            <button
                              className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[var(--color-border)] px-3 text-xs font-semibold hover:border-[var(--color-primary)] disabled:opacity-60"
                              disabled={reviewingId === item.id}
                              onClick={() => {
                                void reviewEnrollment(item.id, 'declined');
                              }}
                              type="button"
                            >
                              <X
                                aria-hidden="true"
                                className="h-4 w-4"
                              />
                              Decline
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </RoleAdminPageLayout>
  );
}
