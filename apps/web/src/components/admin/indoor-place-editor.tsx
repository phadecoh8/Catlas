'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  OptionMenuSelect,
} from '@/components/ui/option-menu-select';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  Building2,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  PlacePhotoField,
} from '@/components/admin/place-photo-field';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';

type BuildingOption = {
  id: string;
  name: string;
};

type IndoorPlace = {
  id: string;
  buildingId: string;
  buildingName: string;
  floor: string;
  name: string;
  type: string;
  description: string;
  photoUrl: string | null;
  photoPublicId: string | null;
  createdAt: string;
  updatedAt: string;
};

type BuildingsResponse = {
  buildings?: BuildingOption[];
  error?: {
    message?: string;
  };
};

type IndoorPlacesResponse = {
  indoorPlaces?: IndoorPlace[];
  error?: {
    message?: string;
  };
};

type IndoorPlaceMutationResponse = {
  indoorPlace?: IndoorPlace;
  error?: {
    message?: string;
  };
};

type DeleteResponse = {
  deletedId?: string;
  error?: {
    message?: string;
  };
};

function compareByName(
  first: IndoorPlace,
  second: IndoorPlace,
): number {
  return first.buildingName.localeCompare(second.buildingName)
    || first.floor.localeCompare(second.floor, undefined, {
      numeric: true,
    })
    || first.name.localeCompare(second.name);
}

function describeIndoorPlace(indoorPlace: IndoorPlace): string {
  return [
    indoorPlace.buildingName,
    indoorPlace.floor,
    indoorPlace.type,
  ]
    .filter(Boolean)
    .join(' - ');
}

export function IndoorPlaceEditor({
  previewMode = false,
}: {
  previewMode?: boolean;
}) {
  const [buildings, setBuildings] = useState<BuildingOption[]>([]);
  const [indoorPlaces, setIndoorPlaces] = useState<IndoorPlace[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [buildingId, setBuildingId] = useState('');
  const [floor, setFloor] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoPublicId, setPhotoPublicId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadPlaces = useCallback(async () => {
    try {
      const [buildingsResponse, indoorPlacesResponse] = await Promise.all([
        fetch('/api/admin/buildings', {
          cache: 'no-store',
        }),
        fetch('/api/admin/indoor-places', {
          cache: 'no-store',
        }),
      ]);
      const buildingsResult = (await buildingsResponse.json()
        .catch(() => null)) as BuildingsResponse | null;
      const indoorPlacesResult = (await indoorPlacesResponse.json()
        .catch(() => null)) as IndoorPlacesResponse | null;

      if (!buildingsResponse.ok) {
        setLoadError(
          buildingsResult?.error?.message
          ?? 'We could not load campus buildings.',
        );
        return;
      }

      if (!indoorPlacesResponse.ok) {
        setLoadError(
          indoorPlacesResult?.error?.message
          ?? 'We could not load indoor places.',
        );
        return;
      }

      const buildingOptions = (buildingsResult?.buildings ?? []).map(
        (building) => {
          return {
            id: building.id,
            name: building.name,
          };
        },
      );

      setBuildings(buildingOptions);
      setIndoorPlaces(
        (indoorPlacesResult?.indoorPlaces ?? [])
          .slice()
          .sort(compareByName),
      );
      setLoadError('');
    } catch {
      setLoadError('We could not load campus indoor places.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    void loadPlaces();
  }, [loadPlaces, previewMode]);

  function resetForm() {
    setEditingId(null);
    setBuildingId('');
    setFloor('');
    setName('');
    setType('');
    setDescription('');
    setPhotoUrl(null);
    setPhotoPublicId(null);
    setFormError('');
  }

  function startEdit(indoorPlace: IndoorPlace) {
    setEditingId(indoorPlace.id);
    setBuildingId(indoorPlace.buildingId);
    setFloor(indoorPlace.floor);
    setName(indoorPlace.name);
    setType(indoorPlace.type);
    setDescription(indoorPlace.description);
    setPhotoUrl(indoorPlace.photoUrl);
    setPhotoPublicId(indoorPlace.photoPublicId);
    setFormError('');
    setSuccessMessage('');
    setConfirmDeleteId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    if (!buildingId) {
      setFormError('Choose a building for this indoor place.');
      return;
    }

    const wasEditing = Boolean(editingId);
    const endpoint = editingId
      ? `/api/admin/indoor-places/${editingId}`
      : '/api/admin/indoor-places';

    setIsSaving(true);

    try {
      const response = await fetch(endpoint, {
        method: editingId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          buildingId,
          floor,
          name,
          type,
          description,
          photoUrl,
          photoPublicId,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as IndoorPlaceMutationResponse | null;

      if (!response.ok || !result?.indoorPlace) {
        setFormError(
          result?.error?.message
          ?? 'We could not save the indoor place. Check the details.',
        );
        return;
      }

      const saved = result.indoorPlace;

      setIndoorPlaces((current) => {
        const next = wasEditing
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [
            ...current,
            saved,
          ];

        return next.sort(compareByName);
      });
      resetForm();
      setSuccessMessage(
        wasEditing ? 'Indoor place updated.' : 'Indoor place added.',
      );
    } catch {
      setFormError(
        'Campus indoor places are unavailable right now. Try again shortly.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(indoorPlaceId: string) {
    setDeletingId(indoorPlaceId);
    setFormError('');
    setSuccessMessage('');

    try {
      const response = await fetch(
        `/api/admin/indoor-places/${indoorPlaceId}`,
        {
          method: 'DELETE',
        },
      );
      const result = (await response.json()
        .catch(() => null)) as DeleteResponse | null;

      if (!response.ok) {
        setFormError(
          result?.error?.message
          ?? 'We could not delete the indoor place. Try again.',
        );
        return;
      }

      setIndoorPlaces(
        (current) => current.filter((item) => item.id !== indoorPlaceId),
      );
      setConfirmDeleteId(null);

      if (editingId === indoorPlaceId) {
        resetForm();
      }

      setSuccessMessage('Indoor place deleted.');
    } catch {
      setFormError(
        'Campus indoor places are unavailable right now. Try again shortly.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="school"
      subtitle="Add and edit rooms, labs and offices inside campus buildings."
      title="Indoor places"
    >
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          Campus indoor places are not loaded in dashboard preview mode.
        </p>
      ) : (
        <>
          {successMessage ? (
            <p
              className="mt-6 rounded-lg border border-[var(--color-success)] bg-[var(--color-surface)] p-4 text-sm text-[var(--color-success-text)]"
              role="status"
            >
              {successMessage}
            </p>
          ) : null}

          <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
            <section
              aria-labelledby="indoor-place-list-heading"
              className="rounded-xl border border-[var(--color-border)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
                <h2
                  className="font-[var(--font-heading)] text-xl font-bold"
                  id="indoor-place-list-heading"
                >
                  Campus indoor places
                </h2>
                <span className="text-sm text-[var(--color-muted)]">
                  {isLoading
                    ? 'Loading...'
                    : `${indoorPlaces.length} ${indoorPlaces.length === 1 ? 'indoor place' : 'indoor places'}`}
                </span>
              </div>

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
                  Loading indoor places...
                </p>
              ) : indoorPlaces.length === 0 ? (
                <p className="p-6 text-sm text-[var(--color-muted)]">
                  No indoor places have been added yet. Use the form to add
                  the first room or office inside a building.
                </p>
              ) : (
                <ul className="grid gap-4 p-4">
                  {indoorPlaces.map((indoorPlace) => (
                    <li
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                      key={indoorPlace.id}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row">
                        {indoorPlace.photoUrl ? (
                          <img
                            alt={`Photo of ${indoorPlace.name}`}
                            className="h-32 w-full rounded-lg object-cover sm:w-44"
                            src={indoorPlace.photoUrl}
                          />
                        ) : (
                          <div className="flex h-32 w-full items-center justify-center rounded-lg border border-dashed border-[var(--color-border)] text-[var(--color-muted)] sm:w-44">
                            <ImagePlus
                              aria-hidden="true"
                              className="h-6 w-6"
                            />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="font-[var(--font-heading)] text-lg font-bold">
                            {indoorPlace.name}
                          </h3>
                          <p className="mt-1 text-sm text-[var(--color-muted)]">
                            {describeIndoorPlace(indoorPlace)}
                          </p>
                          {indoorPlace.description ? (
                            <p className="mt-1 text-sm text-[var(--color-muted)]">
                              {indoorPlace.description}
                            </p>
                          ) : null}
                          <div className="mt-4 flex flex-wrap gap-2">
                            <button
                              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
                              onClick={() => startEdit(indoorPlace)}
                              type="button"
                            >
                              <Pencil
                                aria-hidden="true"
                                className="h-4 w-4"
                              />
                              Edit
                            </button>
                            <button
                              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--color-error)] px-3 py-2 text-sm font-semibold text-[var(--color-error-text)] hover:bg-[var(--color-bg)]"
                              onClick={() => {
                                setConfirmDeleteId(indoorPlace.id);
                              }}
                              type="button"
                            >
                              <Trash2
                                aria-hidden="true"
                                className="h-4 w-4"
                              />
                              Delete
                            </button>
                          </div>
                          {confirmDeleteId === indoorPlace.id ? (
                            <div className="mt-3 rounded-lg border border-[var(--color-error)] p-3">
                              <p className="text-sm">
                                Delete this indoor place?
                              </p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                  className="min-h-10 rounded-md bg-[var(--color-error)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
                                  disabled={deletingId === indoorPlace.id}
                                  onClick={() => void handleDelete(
                                    indoorPlace.id,
                                  )}
                                  type="button"
                                >
                                  {deletingId === indoorPlace.id
                                    ? 'Deleting...'
                                    : 'Delete indoor place'}
                                </button>
                                <button
                                  className="min-h-10 rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
                                  onClick={() => setConfirmDeleteId(null)}
                                  type="button"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6">
              <div className="flex items-center gap-3">
                {editingId ? (
                  <Pencil
                    aria-hidden="true"
                    className="h-5 w-5 text-[var(--color-primary)]"
                  />
                ) : (
                  <Plus
                    aria-hidden="true"
                    className="h-5 w-5 text-[var(--color-primary)]"
                  />
                )}
                <h2 className="font-[var(--font-heading)] text-xl font-bold">
                  {editingId ? 'Edit indoor place' : 'Add an indoor place'}
                </h2>
              </div>

              {!isLoading && buildings.length === 0 ? (
                <div className="mt-4 grid gap-3 text-sm text-[var(--color-muted)]">
                  <p>
                    Add a building before adding indoor places.
                  </p>
                  <Link
                    className="inline-flex min-h-10 w-fit items-center gap-2 rounded-md border border-[var(--color-border)] px-4 py-2 font-semibold text-[var(--color-text)] hover:bg-[var(--color-bg)]"
                    href="/admin/school/buildings"
                  >
                    <Building2 aria-hidden="true" className="h-4 w-4" />
                    Go to buildings
                  </Link>
                </div>
              ) : (
                <ValidatedForm className="mt-5 grid gap-4" onSubmit={handleSubmit}>
                  <label
                    className="admin-login-field"
                    htmlFor="indoor-building"
                  >
                    Building
                    <OptionMenuSelect
                      id="indoor-building"
                      onChange={(event) => setBuildingId(
                        event.target.value,
                      )}
                      required
                      value={buildingId}
                    >
                      <option value="">Choose a building</option>
                      {buildings.map((building) => (
                        <option key={building.id} value={building.id}>
                          {building.name}
                        </option>
                      ))}
                    </OptionMenuSelect>
                  </label>

                  <label
                    className="admin-login-field"
                    htmlFor="indoor-floor"
                  >
                    Floor
                    <input
                      autoComplete="off"
                      id="indoor-floor"
                      maxLength={80}
                      onChange={(event) => setFloor(event.target.value)}
                      placeholder="For example, Ground floor"
                      required
                      value={floor}
                    />
                  </label>

                  <label
                    className="admin-login-field"
                    htmlFor="indoor-name"
                  >
                    Room or place name
                    <input
                      autoComplete="off"
                      id="indoor-name"
                      maxLength={120}
                      onChange={(event) => setName(event.target.value)}
                      required
                      value={name}
                    />
                  </label>

                  <label
                    className="admin-login-field"
                    htmlFor="indoor-type"
                  >
                    Type (optional)
                    <input
                      autoComplete="off"
                      id="indoor-type"
                      maxLength={80}
                      onChange={(event) => setType(event.target.value)}
                      placeholder="For example, Classroom or Lab"
                      value={type}
                    />
                  </label>

                  <label
                    className="admin-login-field"
                    htmlFor="indoor-description"
                  >
                    Description
                    <textarea
                      id="indoor-description"
                      maxLength={2000}
                      onChange={(event) => setDescription(
                        event.target.value,
                      )}
                      placeholder="What this indoor place is used for"
                      rows={3}
                      value={description}
                    />
                  </label>

                  <PlacePhotoField
                    kind="indoor-places"
                    onChange={(photo) => {
                      setPhotoUrl(photo.url);
                      setPhotoPublicId(photo.publicId);
                    }}
                    onError={setFormError}
                    photoUrl={photoUrl}
                  />

                  {formError ? (
                    <p className="admin-login-error" role="alert">
                      {formError}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-3">
                    <button
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-70"
                      disabled={isSaving}
                      type="submit"
                    >
                      <Plus aria-hidden="true" className="h-4 w-4" />
                      {isSaving
                        ? 'Saving...'
                        : editingId
                          ? 'Save changes'
                          : 'Add indoor place'}
                    </button>
                    {editingId ? (
                      <button
                        className="min-h-10 rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
                        disabled={isSaving}
                        onClick={resetForm}
                        type="button"
                      >
                        Cancel edit
                      </button>
                    ) : null}
                  </div>
                </ValidatedForm>
              )}
            </section>
          </div>
        </>
      )}
    </RoleAdminPageLayout>
  );
}
