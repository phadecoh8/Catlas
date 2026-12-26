'use client';

import {
  OptionMenuSelect,
} from '@/components/ui/option-menu-select';

import {
  useState,
  type ChangeEvent,
} from 'react';
import {
  CheckCircle2,
  Download,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';

type ImportKind = 'buildings' | 'locations' | 'indoor-places';
type PreviewRow = {
  rowNumber: number;
  values: Record<string, unknown>;
  errors: Array<{
    field: string;
    message: string;
  }>;
  valid: boolean;
};

type PreviewResult = {
  kind: ImportKind;
  rows: PreviewRow[];
  totalRows: number;
  validRows: number;
  hasErrors: boolean;
  error?: {
    message?: string;
  };
};

const KIND_LABELS: Record<ImportKind, string> = {
  buildings: 'Buildings',
  locations: 'Locations',
  'indoor-places': 'Indoor places',
};

const fieldClass =
  'min-h-11 w-full rounded-md border border-[var(--color-border)] ' +
  'bg-[var(--color-bg)] px-3 py-2 text-sm';
const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md ' +
  'bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

export function BulkUploadManager({
  previewMode = false,
}: {
  previewMode?: boolean;
}) {
  const [kind, setKind] = useState<ImportKind>('buildings');
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  async function runPreview(nextKind: ImportKind, nextCsv: string) {
    setIsChecking(true);
    setPreview(null);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const response = await fetch('/api/admin/bulk-imports/preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kind: nextKind,
          csv: nextCsv,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as PreviewResult | null;

      if (!response.ok || !result) {
        setErrorMessage(
          result?.error?.message
          ?? 'We could not check this CSV file. Try again.',
        );
        return;
      }

      setPreview(result);
    } catch {
      setErrorMessage('We could not check this CSV file. Try again shortly.');
    } finally {
      setIsChecking(false);
    }
  }

  async function handleKindChange(nextKind: ImportKind) {
    setKind(nextKind);
    setCsv('');
    setFileName('');
    setPreview(null);
    setErrorMessage('');
    setSuccessMessage('');
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];

    event.currentTarget.value = '';

    if (!file) {
      return;
    }

    if (file.size > 1024 * 1024) {
      setErrorMessage('Upload a CSV file that is 1 MB or smaller.');
      return;
    }

    const text = await file.text();

    setCsv(text);
    setFileName(file.name);
    await runPreview(kind, text);
  }

  async function handleCommit() {
    if (!csv || !preview || preview.hasErrors) {
      return;
    }

    setIsImporting(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/admin/bulk-imports/commit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kind,
          csv,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as {
          imported?: number;
          rows?: PreviewRow[];
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        if (result?.rows) {
          setPreview({
            kind,
            rows: result.rows,
            totalRows: result.rows.length,
            validRows: result.rows.filter((row) => {
              return row.valid;
            }).length,
            hasErrors: true,
          });
        }

        setErrorMessage(
          result?.error?.message ?? 'Nothing was imported. Try again.',
        );
        return;
      }

      setSuccessMessage(
        `Imported ${result?.imported ?? 0} ${KIND_LABELS[kind].toLowerCase()} rows.`,
      );
      setCsv('');
      setFileName('');
      setPreview(null);
    } catch {
      setErrorMessage('We could not import this file. Try again shortly.');
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="school"
      subtitle="Preview CSV rows first, then import only when every row is valid."
      title="Bulk upload"
    >
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          Bulk uploads are not available in dashboard preview mode.
        </p>
      ) : (
        <div className="mt-6 grid gap-6">
          <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <label
                className="grid gap-2 text-sm font-semibold"
                htmlFor="bulk-kind"
              >
                What are you importing?
                <OptionMenuSelect
                  className={fieldClass}
                  id="bulk-kind"
                  onChange={(event) => {
                    void handleKindChange(event.target.value as ImportKind);
                  }}
                  value={kind}
                >
                  <option value="buildings">Buildings</option>
                  <option value="locations">Locations</option>
                  <option value="indoor-places">Indoor places</option>
                </OptionMenuSelect>
              </label>
              <div className="flex flex-wrap items-end gap-3">
                <a
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
                  download
                  href={`/api/admin/bulk-imports/templates/${kind}`}
                >
                  <Download aria-hidden="true" className="h-4 w-4" />
                  Download {KIND_LABELS[kind]} template
                </a>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white">
                  <Upload aria-hidden="true" className="h-4 w-4" />
                  {isChecking ? 'Checking...' : 'Choose CSV file'}
                  <input
                    accept=".csv,text/csv"
                    className="sr-only"
                    disabled={isChecking || isImporting}
                    onChange={(event) => void handleFileChange(event)}
                    type="file"
                  />
                </label>
              </div>
            </div>
            {fileName ? (
              <p className="mt-3 text-sm text-[var(--color-muted)]">
                {fileName}
              </p>
            ) : null}
            {errorMessage ? (
              <p
                className="mt-3 text-sm text-[var(--color-error-text)]"
                role="alert"
              >
                {errorMessage}
              </p>
            ) : null}
            {successMessage ? (
              <p
                className="mt-3 text-sm text-[var(--color-success-text)]"
                role="status"
              >
                {successMessage}
              </p>
            ) : null}
          </section>

          {preview ? (
            <section className="rounded-xl border border-[var(--color-border)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
                <div>
                  <h2 className="font-[var(--font-heading)] text-xl font-bold">
                    CSV preview
                  </h2>
                  <p className="text-sm text-[var(--color-muted)]">
                    {preview.validRows} of {preview.totalRows} rows are ready.
                    Nothing is saved until you import.
                  </p>
                </div>
                <button
                  className={primaryButtonClass}
                  disabled={
                    isImporting
                    || isChecking
                    || preview.hasErrors
                    || preview.totalRows === 0
                  }
                  onClick={() => void handleCommit()}
                  type="button"
                >
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                  {isImporting ? 'Importing...' : 'Import all rows'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)]">
                      <th className="px-4 py-3 font-semibold">Row</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Values</th>
                      <th className="px-4 py-3 font-semibold">Errors</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row) => {
                      return (
                        <tr
                          className="border-b border-[var(--color-border)] align-top last:border-0"
                          key={row.rowNumber}
                        >
                          <td className="px-4 py-3">{row.rowNumber}</td>
                          <td className="px-4 py-3">
                            {row.valid ? (
                              <span className="inline-flex items-center gap-1 text-[var(--color-success-text)]">
                                <CheckCircle2
                                  aria-hidden="true"
                                  className="h-4 w-4"
                                />
                                Valid
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[var(--color-error-text)]">
                                <XCircle
                                  aria-hidden="true"
                                  className="h-4 w-4"
                                />
                                Fix row
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <dl className="grid gap-1">
                              {Object.entries(row.values).map((entry) => {
                                const key = entry[0];
                                const value = entry[1];

                                return (
                                  <div key={key}>
                                    <dt className="inline font-semibold">
                                      {key}:{' '}
                                    </dt>
                                    <dd className="inline">
                                      {String(value ?? '')}
                                    </dd>
                                  </div>
                                );
                              })}
                            </dl>
                          </td>
                          <td className="px-4 py-3">
                            {row.errors.length === 0 ? (
                              <span className="text-[var(--color-muted)]">-</span>
                            ) : (
                              <ul className="grid gap-1 text-[var(--color-error-text)]">
                                {row.errors.map((error) => {
                                  return (
                                    <li key={`${error.field}-${error.message}`}>
                                      {error.field}: {error.message}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </div>
      )}
    </RoleAdminPageLayout>
  );
}
