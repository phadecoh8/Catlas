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
  BookOpen,
  ClipboardList,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';
import {
  ConfirmDialog,
} from '@/components/ui/dialog';
import {
  formatLagosDateTime,
  toLagosIsoFromLocalInput,
  toLagosLocalInput,
} from '@/lib/format-date';

type LocationOption = {
  id: string;
  name: string;
  buildingName: string;
  kind: 'building' | 'location';
};

type SubmissionMode = 'online' | 'in_school';

type ClassUpdateItem = {
  id: string;
  courseCode: string;
  courseTitle: string;
  venue: string;
  locationId: string | null;
  startsAt: string;
  endsAt: string | null;
  status: 'scheduled' | 'cancelled' | 'moved';
  previousStartsAt: string | null;
  previousEndsAt: string | null;
  previousVenue: string | null;
  notes: string;
};

type AssignmentItem = {
  id: string;
  courseCode: string;
  title: string;
  deadlineAt: string;
  submissionMode: SubmissionMode;
  submissionLocationId: string | null;
  submissionDetails: string;
  notes: string;
};

const fieldClass =
  'min-h-11 w-full rounded-md border border-[var(--color-border)] ' +
  'bg-[var(--color-bg)] px-3 py-2 text-sm';
const labelClass = 'grid gap-2 text-sm font-semibold';
const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md ' +
  'bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white ' +
  'disabled:cursor-not-allowed disabled:opacity-60';
const secondaryButtonClass =
  'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md ' +
  'border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold ' +
  'hover:bg-[var(--color-bg)] disabled:cursor-not-allowed disabled:opacity-60';
const dangerButtonClass =
  'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md ' +
  'border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold ' +
  'text-[var(--color-error-text)] hover:bg-[var(--color-bg)] ' +
  'disabled:cursor-not-allowed disabled:opacity-60';
const cardClass =
  'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4';

function LocationOptions({
  locations,
}: {
  locations: LocationOption[];
}) {
  const buildings = locations.filter((location) => {
    return location.kind === 'building';
  });
  const places = locations.filter((location) => {
    return location.kind !== 'building';
  });

  return (
    <>
      {buildings.length > 0 ? (
        <optgroup label="Buildings">
          {buildings.map((location) => {
            return (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            );
          })}
        </optgroup>
      ) : null}
      {places.length > 0 ? (
        <optgroup label="Campus locations">
          {places.map((location) => {
            return (
              <option key={location.id} value={location.id}>
                {location.name}
                {location.buildingName
                  ? ` Â· ${location.buildingName}`
                  : ''}
              </option>
            );
          })}
        </optgroup>
      ) : null}
    </>
  );
}

function locationLabel(
  locations: LocationOption[],
  locationId: string | null,
): string {
  if (!locationId) {
    return '';
  }

  const matched = locations.find((location) => {
    return location.id === locationId;
  });

  return matched ? matched.name : 'Linked campus place';
}

async function loadLocationOptions(): Promise<LocationOption[]> {
  try {
    const response = await fetch('/api/admin/locations/options', {
      cache: 'no-store',
    });

    if (!response.ok) {
      return [];
    }

    const result = (await response.json()) as {
      locations?: LocationOption[];
    };

    return result.locations ?? [];
  } catch {
    return [];
  }
}

function optionalIso(value: string): string | null {
  return value ? toLagosIsoFromLocalInput(value) : null;
}

export function ClassManager({
  previewMode = false,
}: {
  previewMode?: boolean;
}) {
  const [items, setItems] = useState<ClassUpdateItem[]>([]);
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [venue, setVenue] = useState('');
  const [locationId, setLocationId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [status, setStatus] = useState<'scheduled' | 'cancelled' | 'moved'>(
    'scheduled',
  );
  const [previousVenue, setPreviousVenue] = useState('');
  const [previousStartsAt, setPreviousStartsAt] = useState('');
  const [previousEndsAt, setPreviousEndsAt] = useState('');
  const [notes, setNotes] = useState('');

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');

    try {
      const response = await fetch('/api/admin/class-updates', {
        cache: 'no-store',
      });
      const result = (await response.json()
        .catch(() => null)) as {
          classUpdates?: ClassUpdateItem[];
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setLoadError(
          result?.error?.message ?? 'We could not load class updates.',
        );
        return;
      }

      setItems(result?.classUpdates ?? []);
    } catch {
      setLoadError('Class updates are unavailable right now.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    void loadItems();
    void loadLocationOptions()
      .then((options) => {
        setLocations(options);
      });
  }, [
    loadItems,
    previewMode,
  ]);

  function resetForm() {
    setEditingId(null);
    setCourseCode('');
    setCourseTitle('');
    setVenue('');
    setLocationId('');
    setStartsAt('');
    setEndsAt('');
    setStatus('scheduled');
    setPreviousVenue('');
    setPreviousStartsAt('');
    setPreviousEndsAt('');
    setNotes('');
  }

  function startEdit(item: ClassUpdateItem) {
    setEditingId(item.id);
    setCourseCode(item.courseCode);
    setCourseTitle(item.courseTitle);
    setVenue(item.venue);
    setLocationId(item.locationId ?? '');
    setStartsAt(toLagosLocalInput(item.startsAt));
    setEndsAt(toLagosLocalInput(item.endsAt));
    setStatus(item.status);
    setPreviousVenue(item.previousVenue ?? '');
    setPreviousStartsAt(toLagosLocalInput(item.previousStartsAt));
    setPreviousEndsAt(toLagosLocalInput(item.previousEndsAt));
    setNotes(item.notes);
    setFormError('');
    setActionError('');
    setSuccessMessage('');
  }

  function cancelEdit() {
    resetForm();
    setFormError('');
    setSuccessMessage('');
  }

  async function handleDelete(id: string): Promise<boolean> {
    setActionError('');
    setSuccessMessage('');
    setDeletingId(id);

    try {
      const response = await fetch(`/api/admin/class-updates/${id}`, {
        method: 'DELETE',
      });
      const result = (await response.json()
        .catch(() => null)) as {
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setActionError(
          result?.error?.message ?? 'We could not delete the class update.',
        );
        return false;
      }

      setItems((current) => {
        return current.filter((item) => {
          return item.id !== id;
        });
      });

      if (editingId === id) {
        resetForm();
      }

      setSuccessMessage('Class update deleted.');

      return true;
    } catch {
      setActionError('We could not reach the server. Try again shortly.');

      return false;
    } finally {
      setDeletingId(null);
    }
  }

  function requestDelete(id: string) {
    setActionError('');
    setSuccessMessage('');
    setPendingDeleteId(id);
  }

  async function confirmDelete() {
    if (!pendingDeleteId) {
      return;
    }

    const deleted = await handleDelete(pendingDeleteId);

    if (deleted) {
      setPendingDeleteId(null);
    }
  }

  function cancelDelete() {
    if (deletingId) {
      return;
    }

    setPendingDeleteId(null);
    setActionError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setActionError('');
    setSuccessMessage('');

    const startsAtIso = toLagosIsoFromLocalInput(startsAt);
    const endsAtIso = optionalIso(endsAt);
    const previousStartsAtIso = optionalIso(previousStartsAt);
    const previousEndsAtIso = optionalIso(previousEndsAt);

    if (!startsAtIso) {
      setFormError('Choose the class start date and time.');
      return;
    }

    if (!endsAtIso) {
      setFormError('Choose a valid class end date and time.');
      return;
    }

    if (
      status === 'moved'
      && !previousVenue.trim()
      && !previousStartsAtIso
    ) {
      setFormError('Add the previous venue or time for a moved class.');
      return;
    }

    setIsSaving(true);

    try {
      const response = await fetch(
        editingId
          ? `/api/admin/class-updates/${editingId}`
          : '/api/admin/class-updates',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            courseCode,
            courseTitle,
            venue,
            locationId: locationId || null,
            startsAt: startsAtIso,
            endsAt: endsAtIso,
            status,
            previousVenue: status === 'moved' ? previousVenue || null : null,
            previousStartsAt: status === 'moved'
              ? previousStartsAtIso
              : null,
            previousEndsAt: status === 'moved' ? previousEndsAtIso : null,
            notes: notes || null,
          }),
        },
      );
      const result = (await response.json()
        .catch(() => null)) as {
          classUpdate?: ClassUpdateItem;
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok || !result?.classUpdate) {
        setFormError(
          result?.error?.message ?? 'We could not save the class update.',
        );
        return;
      }

      const saved = result.classUpdate;
      const wasEditing = Boolean(editingId);

      setItems((current) => {
        const next = wasEditing
          ? current.map((item) => {
            return item.id === saved.id ? saved : item;
          })
          : [
            ...current,
            saved,
          ];

        return next.sort((first, second) => {
          return Date.parse(first.startsAt) - Date.parse(second.startsAt);
        });
      });
      resetForm();
      setSuccessMessage(
        wasEditing ? 'Class update updated.' : 'Class update posted.',
      );
    } catch {
      setFormError('We could not reach the server. Try again shortly.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="governor"
      subtitle="Post class updates for your department and level."
      title="Class updates"
    >
      <ConfirmDialog
        busyLabel="Deleting..."
        errorMessage={actionError}
        isBusy={Boolean(pendingDeleteId) && deletingId === pendingDeleteId}
        message="Delete this class update? This cannot be undone."
        onCancel={cancelDelete}
        onConfirm={() => void confirmDelete()}
        open={pendingDeleteId !== null}
        title="Delete class update"
      />
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          Class updates are not loaded in dashboard preview mode.
        </p>
      ) : (
        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
          <section
            aria-labelledby="class-list-heading"
            className="rounded-xl border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
              <h2
                className="font-[var(--font-heading)] text-xl font-bold"
                id="class-list-heading"
              >
                Posted class updates
              </h2>
              <span className="text-sm text-[var(--color-muted)]">
                {isLoading ? 'Loading...' : `${items.length} posted`}
              </span>
            </div>
            {actionError ? (
              <p
                className="border-b border-[var(--color-border)] px-4 py-3 text-sm text-[var(--color-error-text)]"
                role="alert"
              >
                {actionError}
              </p>
            ) : null}
            {loadError ? (
              <p
                className="p-5 text-sm text-[var(--color-error-text)]"
                role="alert"
              >
                {loadError}
              </p>
            ) : isLoading ? (
              <p className="p-5 text-sm text-[var(--color-muted)]">
                Loading class updates...
              </p>
            ) : items.length === 0 ? (
              <p className="p-6 text-sm text-[var(--color-muted)]">
                No class updates have been posted yet.
              </p>
            ) : (
              <ul className="grid gap-4 p-4">
                {items.map((item) => {
                  return (
                    <li className={cardClass} key={item.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <BookOpen
                            aria-hidden="true"
                            className="mt-1 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong>{item.courseCode}</strong>
                              <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-xs font-semibold uppercase">
                                {item.status}
                              </span>
                            </div>
                            <h3 className="mt-1 font-[var(--font-heading)] text-lg font-bold">
                              {item.courseTitle}
                            </h3>
                            <p className="text-sm text-[var(--color-muted)]">
                              {formatLagosDateTime(item.startsAt)}
                              {item.endsAt
                                ? ` to ${formatLagosDateTime(item.endsAt)}`
                                : ''}
                              {' Â· '}
                              {item.venue}
                            </p>
                            {item.previousVenue || item.previousStartsAt ? (
                              <p className="mt-1 text-xs text-[var(--color-muted)]">
                                Was:{' '}
                                {item.previousVenue || 'same venue'}
                                {item.previousStartsAt
                                  ? ` Â· ${formatLagosDateTime(item.previousStartsAt)}`
                                  : ''}
                              </p>
                            ) : null}
                            {item.notes ? (
                              <p className="mt-2 whitespace-pre-line text-sm">
                                {item.notes}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap justify-end gap-2">
                          <button
                            aria-label={`Edit ${item.courseCode}`}
                            className={secondaryButtonClass}
                            disabled={deletingId === item.id}
                            onClick={() => startEdit(item)}
                            type="button"
                          >
                            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            aria-label={`Delete ${item.courseCode}`}
                            className={dangerButtonClass}
                            disabled={deletingId === item.id}
                            onClick={() => requestDelete(item.id)}
                            type="button"
                          >
                            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            {deletingId === item.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="class-form-heading"
            className={cardClass}
          >
            <h2
              className="font-[var(--font-heading)] text-xl font-bold"
              id="class-form-heading"
            >
              {editingId ? 'Edit class update' : 'Post a class update'}
            </h2>
            <ValidatedForm
              className="mt-4 grid gap-4"
              onSubmit={(event) => void handleSubmit(event)}
            >
              <label className={labelClass} htmlFor="class-course-code">
                Course code
                <input
                  className={fieldClass}
                  id="class-course-code"
                  maxLength={30}
                  onChange={(event) => setCourseCode(event.target.value)}
                  required
                  value={courseCode}
                />
              </label>
              <label className={labelClass} htmlFor="class-course-title">
                Course title
                <input
                  className={fieldClass}
                  id="class-course-title"
                  maxLength={160}
                  onChange={(event) => setCourseTitle(event.target.value)}
                  required
                  value={courseTitle}
                />
              </label>
              <label className={labelClass} htmlFor="class-venue">
                Venue
                <input
                  className={fieldClass}
                  id="class-venue"
                  maxLength={160}
                  onChange={(event) => setVenue(event.target.value)}
                  required
                  value={venue}
                />
              </label>
              <label className={labelClass} htmlFor="class-location">
                Campus location (optional)
                <OptionMenuSelect
                  className={fieldClass}
                  id="class-location"
                  onChange={(event) => setLocationId(event.target.value)}
                  value={locationId}
                >
                  <option value="">No linked location</option>
                  <LocationOptions locations={locations} />
                </OptionMenuSelect>
                {locations.length === 0 ? (
                  <span className="text-xs font-normal text-[var(--color-muted)]">
                    No campus buildings or locations are available yet. Ask
                    your School dashboard to add places first.
                  </span>
                ) : null}
              </label>
              <label className={labelClass} htmlFor="class-starts-at">
                Starts (Africa/Lagos)
                <input
                  className={fieldClass}
                  id="class-starts-at"
                  onChange={(event) => setStartsAt(event.target.value)}
                  required
                  type="datetime-local"
                  value={startsAt}
                />
              </label>
              <label className={labelClass} htmlFor="class-ends-at">
                Ends (Africa/Lagos)
                <input
                  className={fieldClass}
                  id="class-ends-at"
                  onChange={(event) => setEndsAt(event.target.value)}
                  required
                  type="datetime-local"
                  value={endsAt}
                />
              </label>
              <label className={labelClass} htmlFor="class-status">
                Status
                <OptionMenuSelect
                  className={fieldClass}
                  id="class-status"
                  onChange={(event) => {
                    return setStatus(
                      event.target.value as
                      'scheduled' | 'cancelled' | 'moved',
                    );
                  }}
                  value={status}
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="moved">Moved</option>
                  <option value="cancelled">Cancelled</option>
                </OptionMenuSelect>
              </label>
              {status === 'moved' ? (
                <>
                  <label className={labelClass} htmlFor="class-previous-venue">
                    Previous venue
                    <input
                      className={fieldClass}
                      id="class-previous-venue"
                      maxLength={160}
                      onChange={(event) => {
                        return setPreviousVenue(event.target.value);
                      }}
                      value={previousVenue}
                    />
                  </label>
                  <label
                    className={labelClass}
                    htmlFor="class-previous-starts-at"
                  >
                    Previous start (Africa/Lagos)
                    <input
                      className={fieldClass}
                      id="class-previous-starts-at"
                      onChange={(event) => {
                        return setPreviousStartsAt(event.target.value);
                      }}
                      type="datetime-local"
                      value={previousStartsAt}
                    />
                  </label>
                  <label
                    className={labelClass}
                    htmlFor="class-previous-ends-at"
                  >
                    Previous end (Africa/Lagos)
                    <input
                      className={fieldClass}
                      id="class-previous-ends-at"
                      onChange={(event) => {
                        return setPreviousEndsAt(event.target.value);
                      }}
                      type="datetime-local"
                      value={previousEndsAt}
                    />
                  </label>
                </>
              ) : null}
              <label className={labelClass} htmlFor="class-notes">
                Notes
                <textarea
                  className={`${fieldClass} min-h-20`}
                  id="class-notes"
                  maxLength={2000}
                  onChange={(event) => setNotes(event.target.value)}
                  value={notes}
                />
              </label>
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
              <div className="flex flex-wrap gap-2">
                <button
                  className={`${primaryButtonClass} flex-1`}
                  disabled={isSaving}
                  type="submit"
                >
                  {isSaving
                    ? editingId
                      ? 'Saving...'
                      : 'Posting...'
                    : editingId
                      ? 'Save changes'
                      : 'Post class update'}
                </button>
                {editingId ? (
                  <button
                    className={secondaryButtonClass}
                    disabled={isSaving}
                    onClick={cancelEdit}
                    type="button"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </ValidatedForm>
          </section>
        </div>
      )}
    </RoleAdminPageLayout>
  );
}

export function AssignmentManager({
  previewMode = false,
}: {
  previewMode?: boolean;
}) {
  const [items, setItems] = useState<AssignmentItem[]>([]);
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [courseCode, setCourseCode] = useState('');
  const [title, setTitle] = useState('');
  const [deadlineAt, setDeadlineAt] = useState('');
  const [submissionMode, setSubmissionMode] =
    useState<SubmissionMode>('in_school');
  const [submissionLocationId, setSubmissionLocationId] = useState('');
  const [submissionDetails, setSubmissionDetails] = useState('');
  const [notes, setNotes] = useState('');

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');

    try {
      const response = await fetch('/api/admin/assignments', {
        cache: 'no-store',
      });
      const result = (await response.json()
        .catch(() => null)) as {
          assignments?: AssignmentItem[];
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setLoadError(
          result?.error?.message ?? 'We could not load assignments.',
        );
        return;
      }

      setItems(result?.assignments ?? []);
    } catch {
      setLoadError('Assignments are unavailable right now.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    void loadItems();
    void loadLocationOptions()
      .then((options) => {
        setLocations(options);
      });
  }, [
    loadItems,
    previewMode,
  ]);

  function resetForm() {
    setEditingId(null);
    setCourseCode('');
    setTitle('');
    setDeadlineAt('');
    setSubmissionMode('in_school');
    setSubmissionLocationId('');
    setSubmissionDetails('');
    setNotes('');
  }

  function startEdit(item: AssignmentItem) {
    setEditingId(item.id);
    setCourseCode(item.courseCode);
    setTitle(item.title);
    setDeadlineAt(toLagosLocalInput(item.deadlineAt));
    setSubmissionMode(
      item.submissionMode === 'online' ? 'online' : 'in_school',
    );
    setSubmissionLocationId(item.submissionLocationId ?? '');
    setSubmissionDetails(item.submissionDetails ?? '');
    setNotes(item.notes);
    setFormError('');
    setActionError('');
    setSuccessMessage('');
  }

  function cancelEdit() {
    resetForm();
    setFormError('');
    setSuccessMessage('');
  }

  async function handleDelete(id: string): Promise<boolean> {
    setActionError('');
    setSuccessMessage('');
    setDeletingId(id);

    try {
      const response = await fetch(`/api/admin/assignments/${id}`, {
        method: 'DELETE',
      });
      const result = (await response.json()
        .catch(() => null)) as {
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setActionError(
          result?.error?.message ?? 'We could not delete the assignment.',
        );
        return false;
      }

      setItems((current) => {
        return current.filter((item) => {
          return item.id !== id;
        });
      });

      if (editingId === id) {
        resetForm();
      }

      setSuccessMessage('Assignment deleted.');

      return true;
    } catch {
      setActionError('We could not reach the server. Try again shortly.');

      return false;
    } finally {
      setDeletingId(null);
    }
  }

  function requestDelete(id: string) {
    setActionError('');
    setSuccessMessage('');
    setPendingDeleteId(id);
  }

  async function confirmDelete() {
    if (!pendingDeleteId) {
      return;
    }

    const deleted = await handleDelete(pendingDeleteId);

    if (deleted) {
      setPendingDeleteId(null);
    }
  }

  function cancelDelete() {
    if (deletingId) {
      return;
    }

    setPendingDeleteId(null);
    setActionError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setActionError('');
    setSuccessMessage('');

    const deadlineIso = toLagosIsoFromLocalInput(deadlineAt);

    if (!deadlineIso) {
      setFormError('Choose the assignment deadline.');
      return;
    }

    if (submissionMode === 'online' && !submissionDetails.trim()) {
      setFormError(
        'Add submission details for online submission, such as a link, '
        + 'class code or instructions.',
      );
      return;
    }

    if (submissionMode === 'in_school' && !submissionLocationId) {
      setFormError('Choose a campus place for in-school submission.');
      return;
    }

    setIsSaving(true);

    try {
      const response = await fetch(
        editingId
          ? `/api/admin/assignments/${editingId}`
          : '/api/admin/assignments',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            courseCode,
            title,
            deadlineAt: deadlineIso,
            submissionMode,
            submissionLocationId: submissionMode === 'in_school'
              ? submissionLocationId
              : null,
            submissionDetails: submissionMode === 'online'
              ? submissionDetails.trim()
              : null,
            notes: notes || null,
          }),
        },
      );
      const result = (await response.json()
        .catch(() => null)) as {
          assignment?: AssignmentItem;
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok || !result?.assignment) {
        setFormError(
          result?.error?.message ?? 'We could not save the assignment.',
        );
        return;
      }

      const saved = result.assignment;
      const wasEditing = Boolean(editingId);

      setItems((current) => {
        const next = wasEditing
          ? current.map((item) => {
            return item.id === saved.id ? saved : item;
          })
          : [
            ...current,
            saved,
          ];

        return next.sort((first, second) => {
          return Date.parse(first.deadlineAt) - Date.parse(second.deadlineAt);
        });
      });
      resetForm();
      setSuccessMessage(
        wasEditing ? 'Assignment updated.' : 'Assignment posted.',
      );
    } catch {
      setFormError('We could not reach the server. Try again shortly.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="governor"
      subtitle="Post assignments for your department and level."
      title="Assignments"
    >
      <ConfirmDialog
        busyLabel="Deleting..."
        errorMessage={actionError}
        isBusy={Boolean(pendingDeleteId) && deletingId === pendingDeleteId}
        message="Delete this assignment? This cannot be undone."
        onCancel={cancelDelete}
        onConfirm={() => void confirmDelete()}
        open={pendingDeleteId !== null}
        title="Delete assignment"
      />
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          Assignments are not loaded in dashboard preview mode.
        </p>
      ) : (
        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
          <section
            aria-labelledby="assignment-list-heading"
            className="rounded-xl border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
              <h2
                className="font-[var(--font-heading)] text-xl font-bold"
                id="assignment-list-heading"
              >
                Posted assignments
              </h2>
              <span className="text-sm text-[var(--color-muted)]">
                {isLoading ? 'Loading...' : `${items.length} posted`}
              </span>
            </div>
            {actionError ? (
              <p
                className="border-b border-[var(--color-border)] px-4 py-3 text-sm text-[var(--color-error-text)]"
                role="alert"
              >
                {actionError}
              </p>
            ) : null}
            {loadError ? (
              <p
                className="p-5 text-sm text-[var(--color-error-text)]"
                role="alert"
              >
                {loadError}
              </p>
            ) : isLoading ? (
              <p className="p-5 text-sm text-[var(--color-muted)]">
                Loading assignments...
              </p>
            ) : items.length === 0 ? (
              <p className="p-6 text-sm text-[var(--color-muted)]">
                No assignments have been posted yet.
              </p>
            ) : (
              <ul className="grid gap-4 p-4">
                {items.map((item) => {
                  return (
                    <li className={cardClass} key={item.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <ClipboardList
                            aria-hidden="true"
                            className="mt-1 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                          />
                          <div className="min-w-0">
                            <strong>{item.courseCode}</strong>
                            <h3 className="mt-1 font-[var(--font-heading)] text-lg font-bold">
                              {item.title}
                            </h3>
                            <p className="text-sm text-[var(--color-muted)]">
                              Due {formatLagosDateTime(item.deadlineAt)}
                            </p>
                            <p className="mt-1 text-sm text-[var(--color-muted)]">
                              {item.submissionMode === 'online'
                                ? 'Online submission'
                                : `In-school submission Â· ${
                                  locationLabel(
                                    locations,
                                    item.submissionLocationId,
                                  ) || 'No place linked'
                                }`}
                            </p>
                            {item.submissionMode === 'online'
                              && item.submissionDetails ? (
                                <p className="mt-2 whitespace-pre-line text-sm">
                                  {item.submissionDetails}
                                </p>
                              ) : null}
                            {item.notes ? (
                              <p className="mt-2 whitespace-pre-line text-sm">
                                {item.notes}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap justify-end gap-2">
                          <button
                            aria-label={`Edit ${item.title}`}
                            className={secondaryButtonClass}
                            disabled={deletingId === item.id}
                            onClick={() => startEdit(item)}
                            type="button"
                          >
                            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            aria-label={`Delete ${item.title}`}
                            className={dangerButtonClass}
                            disabled={deletingId === item.id}
                            onClick={() => requestDelete(item.id)}
                            type="button"
                          >
                            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            {deletingId === item.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="assignment-form-heading"
            className={cardClass}
          >
            <h2
              className="font-[var(--font-heading)] text-xl font-bold"
              id="assignment-form-heading"
            >
              {editingId ? 'Edit assignment' : 'Post an assignment'}
            </h2>
            <ValidatedForm
              className="mt-4 grid gap-4"
              onSubmit={(event) => void handleSubmit(event)}
            >
              <label className={labelClass} htmlFor="assignment-course-code">
                Course code
                <input
                  className={fieldClass}
                  id="assignment-course-code"
                  maxLength={30}
                  onChange={(event) => setCourseCode(event.target.value)}
                  required
                  value={courseCode}
                />
              </label>
              <label className={labelClass} htmlFor="assignment-title">
                Title
                <input
                  className={fieldClass}
                  id="assignment-title"
                  maxLength={160}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                  value={title}
                />
              </label>
              <label className={labelClass} htmlFor="assignment-deadline">
                Deadline (Africa/Lagos)
                <input
                  className={fieldClass}
                  id="assignment-deadline"
                  onChange={(event) => setDeadlineAt(event.target.value)}
                  required
                  type="datetime-local"
                  value={deadlineAt}
                />
              </label>
              <fieldset className="grid gap-2">
                <legend className="text-sm font-semibold">
                  How do students submit?
                </legend>
                <div className="flex flex-wrap gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      checked={submissionMode === 'in_school'}
                      name="assignment-submission-mode"
                      onChange={() => setSubmissionMode('in_school')}
                      type="radio"
                    />
                    In school (a campus place)
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      checked={submissionMode === 'online'}
                      name="assignment-submission-mode"
                      onChange={() => setSubmissionMode('online')}
                      type="radio"
                    />
                    Online (link, code or details)
                  </label>
                </div>
              </fieldset>
              {submissionMode === 'online' ? (
                <label
                  className={labelClass}
                  htmlFor="assignment-submission-details"
                >
                  Submission details
                  <textarea
                    className={`${fieldClass} min-h-20`}
                    id="assignment-submission-details"
                    maxLength={2000}
                    onChange={(event) => {
                      return setSubmissionDetails(event.target.value);
                    }}
                    placeholder="Paste the link, class code or instructions"
                    required
                    value={submissionDetails}
                  />
                </label>
              ) : (
                <label
                  className={labelClass}
                  htmlFor="assignment-submission-location"
                >
                  Submission place
                  <OptionMenuSelect
                    className={fieldClass}
                    id="assignment-submission-location"
                    onChange={(event) => {
                      return setSubmissionLocationId(event.target.value);
                    }}
                    required
                    value={submissionLocationId}
                  >
                    <option value="">Choose a campus place</option>
                    <LocationOptions locations={locations} />
                  </OptionMenuSelect>
                  {locations.length === 0 ? (
                    <span className="text-xs font-normal text-[var(--color-muted)]">
                      No campus buildings or locations are available yet. Ask
                      your School dashboard to add places first.
                    </span>
                  ) : null}
                </label>
              )}
              <label className={labelClass} htmlFor="assignment-notes">
                Notes
                <textarea
                  className={`${fieldClass} min-h-20`}
                  id="assignment-notes"
                  maxLength={2000}
                  onChange={(event) => setNotes(event.target.value)}
                  value={notes}
                />
              </label>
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
              <div className="flex flex-wrap gap-2">
                <button
                  className={`${primaryButtonClass} flex-1`}
                  disabled={isSaving}
                  type="submit"
                >
                  {isSaving
                    ? editingId
                      ? 'Saving...'
                      : 'Posting...'
                    : editingId
                      ? 'Save changes'
                      : 'Post assignment'}
                </button>
                {editingId ? (
                  <button
                    className={secondaryButtonClass}
                    disabled={isSaving}
                    onClick={cancelEdit}
                    type="button"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </ValidatedForm>
          </section>
        </div>
      )}
    </RoleAdminPageLayout>
  );
}
