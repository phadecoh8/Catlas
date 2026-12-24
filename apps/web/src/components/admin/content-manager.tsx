'use client';

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  CalendarDays,
  Megaphone,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  RoleAdminPageLayout,
  type AdminRoleKey,
} from '@/components/admin/role-admin-shell';
import {
  ConfirmDialog,
} from '@/components/ui/dialog';
import {
  formatLagosDateTime,
  toLagosIsoFromLocalInput,
  toLagosLocalInput,
} from '@/lib/format-date';

export type ContentManagerKind = 'announcements' | 'events';

type AnnouncementItem = {
  id: string;
  title: string;
  body: string;
  scope: string;
  authorRole: string;
  createdAt: string;
};

type EventItem = {
  id: string;
  title: string;
  description: string;
  venue: string;
  startsAt: string;
  endsAt: string | null;
  scope: string;
};

type ListResponse = {
  announcements?: AnnouncementItem[];
  events?: EventItem[];
  error?: {
    message?: string;
  };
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

export function ContentManager({
  kind,
  previewMode = false,
  role,
}: {
  kind: ContentManagerKind;
  previewMode?: boolean;
  role: AdminRoleKey;
}) {
  const isAnnouncements = kind === 'announcements';
  const title = isAnnouncements ? 'Announcements' : 'Events';
  const endpoint = isAnnouncements
    ? '/api/admin/announcements'
    : '/api/admin/events';
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [titleValue, setTitleValue] = useState('');
  const [bodyValue, setBodyValue] = useState('');
  const [descriptionValue, setDescriptionValue] = useState('');
  const [venueValue, setVenueValue] = useState('');
  const [startsAtValue, setStartsAtValue] = useState('');
  const [endsAtValue, setEndsAtValue] = useState('');

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');

    try {
      const response = await fetch(endpoint, {
        cache: 'no-store',
      });
      const result = (await response.json()
        .catch(() => null)) as ListResponse | null;

      if (!response.ok) {
        setLoadError(
          result?.error?.message ?? `We could not load ${kind}.`,
        );
        return;
      }

      if (isAnnouncements) {
        setAnnouncements(result?.announcements ?? []);
      } else {
        setEvents(result?.events ?? []);
      }
    } catch {
      setLoadError(`We could not load ${kind}. Try again shortly.`);
    } finally {
      setIsLoading(false);
    }
  }, [
    endpoint,
    isAnnouncements,
    kind,
  ]);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    void loadItems();
  }, [
    loadItems,
    previewMode,
  ]);

  function resetForm() {
    setEditingId(null);
    setTitleValue('');
    setBodyValue('');
    setDescriptionValue('');
    setVenueValue('');
    setStartsAtValue('');
    setEndsAtValue('');
  }

  function startEditAnnouncement(item: AnnouncementItem) {
    setEditingId(item.id);
    setTitleValue(item.title);
    setBodyValue(item.body);
    setFormError('');
    setActionError('');
    setSuccessMessage('');
  }

  function startEditEvent(item: EventItem) {
    setEditingId(item.id);
    setTitleValue(item.title);
    setDescriptionValue(item.description);
    setVenueValue(item.venue);
    setStartsAtValue(toLagosLocalInput(item.startsAt));
    setEndsAtValue(toLagosLocalInput(item.endsAt));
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
    const noun = isAnnouncements ? 'announcement' : 'event';

    setActionError('');
    setSuccessMessage('');
    setDeletingId(id);

    try {
      const response = await fetch(`${endpoint}/${id}`, {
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
          result?.error?.message ?? `We could not delete the ${noun}.`,
        );
        return false;
      }

      if (isAnnouncements) {
        setAnnouncements((current) => {
          return current.filter((item) => {
            return item.id !== id;
          });
        });
      } else {
        setEvents((current) => {
          return current.filter((item) => {
            return item.id !== id;
          });
        });
      }

      if (editingId === id) {
        resetForm();
      }

      setSuccessMessage(
        isAnnouncements ? 'Announcement deleted.' : 'Event deleted.',
      );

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
    setSuccessMessage('');
    setActionError('');

    let payload: Record<string, unknown>;

    if (isAnnouncements) {
      payload = {
        title: titleValue,
        body: bodyValue,
      };
    } else {
      const startsAt = toLagosIsoFromLocalInput(startsAtValue);
      const endsAt = endsAtValue
        ? toLagosIsoFromLocalInput(endsAtValue)
        : null;

      if (!startsAt) {
        setFormError('Choose the event start date and time.');
        return;
      }

      if (endsAt === null && endsAtValue) {
        setFormError('Choose a valid event end date and time.');
        return;
      }

      payload = {
        title: titleValue,
        description: descriptionValue,
        venue: venueValue,
        startsAt,
        endsAt,
      };
    }

    setIsSaving(true);

    try {
      const response = await fetch(
        editingId ? `${endpoint}/${editingId}` : endpoint,
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      );
      const result = (await response.json()
        .catch(() => null)) as {
          announcement?: AnnouncementItem;
          event?: EventItem;
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        const noun = isAnnouncements ? 'announcement' : 'event';

        setFormError(
          result?.error?.message
          ?? `We could not ${editingId ? 'update' : 'save'} the ${noun}.`,
        );
        return;
      }

      if (isAnnouncements && result?.announcement) {
        const saved = result.announcement;

        setAnnouncements((current) => {
          if (editingId) {
            return current.map((item) => {
              return item.id === saved.id ? saved : item;
            });
          }

          return [
            saved,
            ...current,
          ];
        });
      }

      if (!isAnnouncements && result?.event) {
        const saved = result.event;

        setEvents((current) => {
          const next = editingId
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
      }

      const wasEditing = Boolean(editingId);

      resetForm();
      setSuccessMessage(
        isAnnouncements
          ? wasEditing
            ? 'Announcement updated.'
            : 'Announcement posted.'
          : wasEditing
            ? 'Event updated.'
            : 'Event posted.',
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
      role={role}
      subtitle={
        isAnnouncements
          ? 'Post announcements for the students in your scope.'
          : 'Post campus events for the students in your scope.'
      }
      title={title}
    >
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          {title} are not loaded in dashboard preview mode.
        </p>
      ) : (
        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
          <section
            aria-labelledby="content-list-heading"
            className="rounded-xl border border-[var(--color-border)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
              <h2
                className="font-[var(--font-heading)] text-xl font-bold"
                id="content-list-heading"
              >
                Posted {title.toLowerCase()}
              </h2>
              <span className="text-sm text-[var(--color-muted)]">
                {isLoading
                  ? 'Loading...'
                  : `${isAnnouncements ? announcements.length : events.length} posted`}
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
              <p
                className="p-5 text-sm text-[var(--color-muted)]"
                role="status"
              >
                Loading {title.toLowerCase()}...
              </p>
            ) : isAnnouncements ? (
              announcements.length === 0 ? (
                <p className="p-6 text-sm text-[var(--color-muted)]">
                  Nothing has been posted yet.
                </p>
              ) : (
                <ul className="grid gap-4 p-4">
                  {announcements.map((item) => {
                    return (
                      <li
                        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                        key={item.id}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-3">
                            <Megaphone
                              aria-hidden="true"
                              className="mt-1 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                            />
                            <div className="min-w-0">
                              <h3 className="font-[var(--font-heading)] text-lg font-bold">
                                {item.title}
                              </h3>
                              <p className="text-xs text-[var(--color-muted)]">
                                {item.scope} ·{' '}
                                {formatLagosDateTime(item.createdAt)}
                              </p>
                              <p className="mt-2 whitespace-pre-line text-sm">
                                {item.body}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-wrap justify-end gap-2">
                            <button
                              aria-label={`Edit ${item.title}`}
                              className={secondaryButtonClass}
                              disabled={deletingId === item.id}
                              onClick={() => startEditAnnouncement(item)}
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
              )
            ) : events.length === 0 ? (
              <p className="p-6 text-sm text-[var(--color-muted)]">
                No events have been posted yet.
              </p>
            ) : (
              <ul className="grid gap-4 p-4">
                {events.map((item) => {
                  return (
                    <li
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                      key={item.id}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <CalendarDays
                            aria-hidden="true"
                            className="mt-1 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                          />
                          <div className="min-w-0">
                            <h3 className="font-[var(--font-heading)] text-lg font-bold">
                              {item.title}
                            </h3>
                            <p className="text-xs text-[var(--color-muted)]">
                              {formatLagosDateTime(item.startsAt)}
                              {item.endsAt
                                ? ` to ${formatLagosDateTime(item.endsAt)}`
                                : ''}
                              {item.venue ? ` · ${item.venue}` : ''}
                            </p>
                            {item.description ? (
                              <p className="mt-2 whitespace-pre-line text-sm">
                                {item.description}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap justify-end gap-2">
                          <button
                            aria-label={`Edit ${item.title}`}
                            className={secondaryButtonClass}
                            disabled={deletingId === item.id}
                            onClick={() => startEditEvent(item)}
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
            aria-labelledby="content-form-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          >
            <h2
              className="font-[var(--font-heading)] text-xl font-bold"
              id="content-form-heading"
            >
              {editingId
                ? `Edit ${isAnnouncements ? 'announcement' : 'event'}`
                : `Post ${isAnnouncements ? 'an announcement' : 'an event'}`}
            </h2>
            <form
              className="mt-4 grid gap-4"
              onSubmit={(event) => void handleSubmit(event)}
            >
              <label className={labelClass} htmlFor="content-title">
                Title
                <input
                  className={fieldClass}
                  id="content-title"
                  maxLength={160}
                  onChange={(event) => setTitleValue(event.target.value)}
                  required
                  value={titleValue}
                />
              </label>
              {isAnnouncements ? (
                <label className={labelClass} htmlFor="content-body">
                  Message
                  <textarea
                    className={`${fieldClass} min-h-28`}
                    id="content-body"
                    maxLength={4000}
                    onChange={(event) => setBodyValue(event.target.value)}
                    required
                    value={bodyValue}
                  />
                </label>
              ) : (
                <>
                  <label className={labelClass} htmlFor="content-description">
                    Description
                    <textarea
                      className={`${fieldClass} min-h-24`}
                      id="content-description"
                      maxLength={2000}
                      onChange={(event) => {
                        return setDescriptionValue(event.target.value);
                      }}
                      value={descriptionValue}
                    />
                  </label>
                  <label className={labelClass} htmlFor="content-venue">
                    Venue
                    <input
                      className={fieldClass}
                      id="content-venue"
                      maxLength={160}
                      onChange={(event) => setVenueValue(event.target.value)}
                      value={venueValue}
                    />
                  </label>
                  <label className={labelClass} htmlFor="content-starts-at">
                    Starts (Africa/Lagos)
                    <input
                      className={fieldClass}
                      id="content-starts-at"
                      onChange={(event) => {
                        return setStartsAtValue(event.target.value);
                      }}
                      required
                      type="datetime-local"
                      value={startsAtValue}
                    />
                  </label>
                  <label className={labelClass} htmlFor="content-ends-at">
                    Ends (Africa/Lagos)
                    <input
                      className={fieldClass}
                      id="content-ends-at"
                      onChange={(event) => {
                        return setEndsAtValue(event.target.value);
                      }}
                      type="datetime-local"
                      value={endsAtValue}
                    />
                  </label>
                </>
              )}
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
                      : `Post ${isAnnouncements ? 'announcement' : 'event'}`}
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
            </form>
          </section>
        </div>
      )}
      <ConfirmDialog
        busyLabel="Deleting..."
        errorMessage={actionError}
        isBusy={Boolean(pendingDeleteId) && deletingId === pendingDeleteId}
        message={
          `Delete this ${isAnnouncements ? 'announcement' : 'event'}? `
          + 'This cannot be undone.'
        }
        onCancel={cancelDelete}
        onConfirm={() => void confirmDelete()}
        open={pendingDeleteId !== null}
        title={`Delete ${isAnnouncements ? 'announcement' : 'event'}`}
      />
    </RoleAdminPageLayout>
  );
}
