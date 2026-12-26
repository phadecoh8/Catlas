'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  Building2,
  Clock,
  ImagePlus,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  PlacePhotoField,
} from '@/components/admin/place-photo-field';
import {
  CoordinateMapPicker,
} from '@/components/admin/coordinate-map-picker';
import {
  RoleAdminPageLayout,
} from '@/components/admin/role-admin-shell';

type Building = {
  id: string;
  name: string;
  description: string;
  photoUrl: string | null;
  photoPublicId: string | null;
  lat: number | null;
  lng: number | null;
  openingHours: string;
  createdAt: string;
  updatedAt: string;
};

type BuildingListResponse = {
  buildings?: Building[];
  error?: {
    message?: string;
  };
};

type BuildingMutationResponse = {
  building?: Building;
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

function compareByName(first: Building, second: Building): number {
  return first.name.localeCompare(second.name);
}

function parseCoordinate(value: string): number | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  const parsed = Number(trimmed);

  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function coordinateValue(value: string): number | null {
  const parsed = parseCoordinate(value);

  return parsed !== null && Number.isFinite(parsed) ? parsed : null;
}

function formatCoordinates(building: Building): string {
  if (building.lat === null || building.lng === null) {
    return 'No coordinates yet';
  }

  return `${building.lat}, ${building.lng}`;
}

export function BuildingEditor({
  previewMode = false,
}: {
  previewMode?: boolean;
}) {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [openingHours, setOpeningHours] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoPublicId, setPhotoPublicId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadBuildings = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/buildings', {
        cache: 'no-store',
      });
      const result = (await response.json()
        .catch(() => null)) as BuildingListResponse | null;

      if (!response.ok) {
        setLoadError(
          result?.error?.message
          ?? 'We could not load campus buildings.',
        );
        return;
      }

      setBuildings(result?.buildings ?? []);
      setLoadError('');
    } catch {
      setLoadError('We could not load campus buildings.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    void loadBuildings();
  }, [loadBuildings, previewMode]);

  function resetForm() {
    setEditingId(null);
    setName('');
    setDescription('');
    setOpeningHours('');
    setLat('');
    setLng('');
    setPhotoUrl(null);
    setPhotoPublicId(null);
    setFormError('');
  }

  function startEdit(building: Building) {
    setEditingId(building.id);
    setName(building.name);
    setDescription(building.description);
    setOpeningHours(building.openingHours);
    setLat(building.lat === null ? '' : String(building.lat));
    setLng(building.lng === null ? '' : String(building.lng));
    setPhotoUrl(building.photoUrl);
    setPhotoPublicId(building.photoPublicId);
    setFormError('');
    setSuccessMessage('');
    setConfirmDeleteId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const latValue = parseCoordinate(lat);
    const lngValue = parseCoordinate(lng);

    if (Number.isNaN(latValue) || Number.isNaN(lngValue)) {
      setFormError(
        'Enter coordinates as decimal numbers, for example 7.1234.',
      );
      return;
    }

    const wasEditing = Boolean(editingId);
    const endpoint = editingId
      ? `/api/admin/buildings/${editingId}`
      : '/api/admin/buildings';

    setIsSaving(true);

    try {
      const response = await fetch(endpoint, {
        method: editingId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          description,
          openingHours,
          photoUrl,
          photoPublicId,
          lat: latValue,
          lng: lngValue,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as BuildingMutationResponse | null;

      if (!response.ok || !result?.building) {
        setFormError(
          result?.error?.message
          ?? 'We could not save the building. Check the details and try again.',
        );
        return;
      }

      const saved = result.building;

      setBuildings((current) => {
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
        wasEditing ? 'Building updated.' : 'Building added.',
      );
    } catch {
      setFormError(
        'Campus buildings are unavailable right now. Try again shortly.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(buildingId: string) {
    setDeletingId(buildingId);
    setFormError('');
    setSuccessMessage('');

    try {
      const response = await fetch(`/api/admin/buildings/${buildingId}`, {
        method: 'DELETE',
      });
      const result = (await response.json()
        .catch(() => null)) as DeleteResponse | null;

      if (!response.ok) {
        setFormError(
          result?.error?.message
          ?? 'We could not delete the building. Try again.',
        );
        return;
      }

      setBuildings(
        (current) => current.filter((item) => item.id !== buildingId),
      );
      setConfirmDeleteId(null);

      if (editingId === buildingId) {
        resetForm();
      }

      setSuccessMessage('Building deleted.');
    } catch {
      setFormError(
        'Campus buildings are unavailable right now. Try again shortly.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="school"
      subtitle="Add and edit campus buildings, photos and coordinates."
      title="Buildings"
    >
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          Campus buildings are not loaded in dashboard preview mode.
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
              aria-labelledby="building-list-heading"
              className="rounded-xl border border-[var(--color-border)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
                <h2
                  className="font-[var(--font-heading)] text-xl font-bold"
                  id="building-list-heading"
                >
                  Campus buildings
                </h2>
                <span className="text-sm text-[var(--color-muted)]">
                  {isLoading
                    ? 'Loading...'
                    : `${buildings.length} ${buildings.length === 1 ? 'building' : 'buildings'}`}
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
                  Loading campus buildings...
                </p>
              ) : buildings.length === 0 ? (
                <p className="p-6 text-sm text-[var(--color-muted)]">
                  No buildings have been added yet. Use the form to add the
                  first building for your school.
                </p>
              ) : (
                <ul className="grid gap-4 p-4">
                  {buildings.map((building) => (
                    <li
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                      key={building.id}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row">
                        {building.photoUrl ? (
                          <img
                            alt={`Photo of ${building.name}`}
                            className="h-32 w-full rounded-lg object-cover sm:w-44"
                            src={building.photoUrl}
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
                            {building.name}
                          </h3>
                          {building.description ? (
                            <p className="mt-1 text-sm text-[var(--color-muted)]">
                              {building.description}
                            </p>
                          ) : null}
                          <div className="mt-3 grid gap-1 text-sm text-[var(--color-muted)]">
                            {building.openingHours ? (
                              <p className="flex items-start gap-2">
                                <Clock
                                  aria-hidden="true"
                                  className="mt-0.5 h-4 w-4 shrink-0"
                                />
                                <span>{building.openingHours}</span>
                              </p>
                            ) : null}
                            <p className="flex items-start gap-2">
                              <MapPin
                                aria-hidden="true"
                                className="mt-0.5 h-4 w-4 shrink-0"
                              />
                              <span>{formatCoordinates(building)}</span>
                            </p>
                          </div>
                          <div className="mt-4 flex flex-wrap gap-2">
                            <button
                              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
                              onClick={() => startEdit(building)}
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
                                setConfirmDeleteId(building.id);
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
                          {confirmDeleteId === building.id ? (
                            <div className="mt-3 rounded-lg border border-[var(--color-error)] p-3">
                              <p className="text-sm">
                                Delete this building? Any locations and
                                indoor places inside it are deleted too.
                              </p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                  className="min-h-10 rounded-md bg-[var(--color-error)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
                                  disabled={deletingId === building.id}
                                  onClick={() => void handleDelete(
                                    building.id,
                                  )}
                                  type="button"
                                >
                                  {deletingId === building.id
                                    ? 'Deleting...'
                                    : 'Delete building'}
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
                  {editingId ? 'Edit building' : 'Add a building'}
                </h2>
              </div>

              <ValidatedForm className="mt-5 grid gap-4" onSubmit={handleSubmit}>
                <label
                  className="admin-login-field"
                  htmlFor="building-name"
                >
                  Building name
                  <input
                    autoComplete="off"
                    id="building-name"
                    maxLength={120}
                    onChange={(event) => setName(event.target.value)}
                    required
                    value={name}
                  />
                </label>

                <label
                  className="admin-login-field"
                  htmlFor="building-description"
                >
                  Description
                  <textarea
                    id="building-description"
                    maxLength={2000}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="What the building is used for"
                    rows={3}
                    value={description}
                  />
                </label>

                <label
                  className="admin-login-field"
                  htmlFor="building-opening-hours"
                >
                  Opening hours (optional)
                  <input
                    autoComplete="off"
                    id="building-opening-hours"
                    maxLength={200}
                    onChange={(event) => setOpeningHours(event.target.value)}
                    placeholder="For example, weekdays 8:00 to 17:00"
                    value={openingHours}
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label
                    className="admin-login-field"
                    htmlFor="building-lat"
                  >
                    Latitude
                    <input
                      autoComplete="off"
                      id="building-lat"
                      inputMode="decimal"
                      max={90}
                      min={-90}
                      onChange={(event) => setLat(event.target.value)}
                      placeholder="7.1234"
                      step="any"
                      type="number"
                      value={lat}
                    />
                  </label>
                  <label
                    className="admin-login-field"
                    htmlFor="building-lng"
                  >
                    Longitude
                    <input
                      autoComplete="off"
                      id="building-lng"
                      inputMode="decimal"
                      max={180}
                      min={-180}
                      onChange={(event) => setLng(event.target.value)}
                      placeholder="5.5678"
                      step="any"
                      type="number"
                      value={lng}
                    />
                  </label>
                </div>

                <CoordinateMapPicker
                  lat={coordinateValue(lat)}
                  lng={coordinateValue(lng)}
                  onPick={(coordinate) => {
                    setLat(String(coordinate.lat));
                    setLng(String(coordinate.lng));
                  }}
                />

                <PlacePhotoField
                  kind="buildings"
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
                    <Building2 aria-hidden="true" className="h-4 w-4" />
                    {isSaving
                      ? 'Saving...'
                      : editingId
                        ? 'Save changes'
                        : 'Add building'}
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
            </section>
          </div>
        </>
      )}
    </RoleAdminPageLayout>
  );
}
