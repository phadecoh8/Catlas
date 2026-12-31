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
  Eye,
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

type BuildingOption = {
  id: string;
  name: string;
};

type Location = {
  id: string;
  buildingId: string;
  buildingName: string;
  name: string;
  category: string;
  description: string;
  photoUrl: string | null;
  photoPublicId: string | null;
  lat: number | null;
  lng: number | null;
  visitorAccessible: boolean;
  createdAt: string;
  updatedAt: string;
};

type BuildingsResponse = {
  buildings?: BuildingOption[];
  error?: {
    message?: string;
  };
};

type LocationsResponse = {
  locations?: Location[];
  error?: {
    message?: string;
  };
};

type LocationMutationResponse = {
  location?: Location;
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

function compareByName(first: Location, second: Location): number {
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

function formatCoordinates(location: Location): string {
  if (location.lat === null || location.lng === null) {
    return 'No coordinates yet';
  }

  return `${location.lat}, ${location.lng}`;
}

function normalizeCategoryOption(
  value: string,
  options: readonly string[] | null,
): string {
  if (!options) {
    return value;
  }

  const normalized = value.trim()
    .toLowerCase();
  const match = options.find((option) => {
    return option.toLowerCase() === normalized;
  });

  return match ?? value;
}

export function LocationEditor({
  categoryOptions,
  previewMode = false,
}: {
  categoryOptions?: readonly string[];
  previewMode?: boolean;
}) {
  const options = categoryOptions ?? null;
  const isCategoryMode = options !== null;
  const [buildings, setBuildings] = useState<BuildingOption[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [buildingId, setBuildingId] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoPublicId, setPhotoPublicId] = useState<string | null>(null);
  const [visitorAccessible, setVisitorAccessible] = useState(false);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadPlaces = useCallback(async () => {
    try {
      const [buildingsResponse, locationsResponse] = await Promise.all([
        fetch('/api/admin/buildings', {
          cache: 'no-store',
        }),
        fetch('/api/admin/locations', {
          cache: 'no-store',
        }),
      ]);
      const buildingsResult = (await buildingsResponse.json()
        .catch(() => null)) as BuildingsResponse | null;
      const locationsResult = (await locationsResponse.json()
        .catch(() => null)) as LocationsResponse | null;

      if (!buildingsResponse.ok) {
        setLoadError(
          buildingsResult?.error?.message
          ?? 'We could not load campus buildings.',
        );
        return;
      }

      if (!locationsResponse.ok) {
        setLoadError(
          locationsResult?.error?.message
          ?? 'We could not load campus locations.',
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
      setLocations(locationsResult?.locations ?? []);
      setLoadError('');
    } catch {
      setLoadError('We could not load campus places.');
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
    setName('');
    setCategory('');
    setDescription('');
    setLat('');
    setLng('');
    setPhotoUrl(null);
    setPhotoPublicId(null);
    setVisitorAccessible(false);
    setFormError('');
  }

  const visibleLocations = options
    ? locations.filter((location) => {
      const normalized = location.category.trim()
        .toLowerCase();

      return options.some((option) => {
        return option.toLowerCase() === normalized;
      });
    })
    : locations;

  function startEdit(location: Location) {
    setEditingId(location.id);
    setBuildingId(location.buildingId);
    setName(location.name);
    setCategory(normalizeCategoryOption(location.category, options));
    setDescription(location.description);
    setLat(location.lat === null ? '' : String(location.lat));
    setLng(location.lng === null ? '' : String(location.lng));
    setPhotoUrl(location.photoUrl);
    setPhotoPublicId(location.photoPublicId);
    setVisitorAccessible(location.visitorAccessible);
    setFormError('');
    setSuccessMessage('');
    setConfirmDeleteId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    if (!buildingId) {
      setFormError(
        isCategoryMode
          ? 'Choose a building for this essential place.'
          : 'Choose a building for this location.',
      );
      return;
    }

    if (options && !options.includes(category)) {
      setFormError('Choose a category for this essential place.');
      return;
    }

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
      ? `/api/admin/locations/${editingId}`
      : '/api/admin/locations';

    setIsSaving(true);

    try {
      const response = await fetch(endpoint, {
        method: editingId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          buildingId,
          name,
          category,
          description,
          photoUrl,
          photoPublicId,
          lat: latValue,
          lng: lngValue,
          visitorAccessible,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as LocationMutationResponse | null;

      if (!response.ok || !result?.location) {
        setFormError(
          result?.error?.message
          ?? (
            isCategoryMode
              ? 'We could not save the essential place. Check the details and try again.'
              : 'We could not save the location. Check the details and try again.'
          ),
        );
        return;
      }

      const saved = result.location;

      setLocations((current) => {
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
        isCategoryMode
          ? wasEditing
            ? 'Essential place updated.'
            : 'Essential place added.'
          : wasEditing
            ? 'Location updated.'
            : 'Location added.',
      );
    } catch {
      setFormError(
        isCategoryMode
          ? 'Essential places are unavailable right now. Try again shortly.'
          : 'Campus locations are unavailable right now. Try again shortly.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(locationId: string) {
    setDeletingId(locationId);
    setFormError('');
    setSuccessMessage('');

    try {
      const response = await fetch(`/api/admin/locations/${locationId}`, {
        method: 'DELETE',
      });
      const result = (await response.json()
        .catch(() => null)) as DeleteResponse | null;

      if (!response.ok) {
        setFormError(
          result?.error?.message
          ?? (
            isCategoryMode
              ? 'We could not delete the essential place. Try again.'
              : 'We could not delete the location. Try again.'
          ),
        );
        return;
      }

      setLocations(
        (current) => current.filter((item) => item.id !== locationId),
      );
      setConfirmDeleteId(null);

      if (editingId === locationId) {
        resetForm();
      }

      setSuccessMessage(
        isCategoryMode ? 'Essential place deleted.' : 'Location deleted.',
      );
    } catch {
      setFormError(
        isCategoryMode
          ? 'Essential places are unavailable right now. Try again shortly.'
          : 'Campus locations are unavailable right now. Try again shortly.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role="school"
      subtitle={
        isCategoryMode
          ? 'Add and manage essential places such as CBT centres, ICT centres, mini marts and relaxation centres.'
          : 'Add and edit places inside campus buildings, photos and visitor access.'
      }
      title={isCategoryMode ? 'Essentials' : 'Locations'}
    >
      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          {isCategoryMode
            ? 'Essential places are not loaded in dashboard preview mode.'
            : 'Campus locations are not loaded in dashboard preview mode.'}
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
              aria-labelledby="location-list-heading"
              className="rounded-xl border border-[var(--color-border)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
                <h2
                  className="font-[var(--font-heading)] text-xl font-bold"
                  id="location-list-heading"
                >
                  {isCategoryMode ? 'Essential places' : 'Campus locations'}
                </h2>
                <span className="text-sm text-[var(--color-muted)]">
                  {isLoading
                    ? 'Loading...'
                    : `${visibleLocations.length} ${
                      isCategoryMode
                        ? visibleLocations.length === 1
                          ? 'essential place'
                          : 'essential places'
                        : visibleLocations.length === 1
                          ? 'location'
                          : 'locations'
                    }`}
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
                  {isCategoryMode
                    ? 'Loading essential places...'
                    : 'Loading campus locations...'}
                </p>
              ) : visibleLocations.length === 0 ? (
                <p className="p-6 text-sm text-[var(--color-muted)]">
                  {isCategoryMode
                    ? 'No essential places have been added yet. Use the form to add the first one.'
                    : 'No locations have been added yet. Use the form to add the first location for a building.'}
                </p>
              ) : (
                <ul className="grid gap-4 p-4">
                  {visibleLocations.map((location) => (
                    <li
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                      key={location.id}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row">
                        {location.photoUrl ? (
                          <img
                            alt={`Photo of ${location.name}`}
                            className="h-32 w-full rounded-lg object-cover sm:w-44"
                            src={location.photoUrl}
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
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-[var(--font-heading)] text-lg font-bold">
                              {location.name}
                            </h3>
                            {location.visitorAccessible ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-xs font-semibold text-[var(--color-muted)]">
                                <Eye
                                  aria-hidden="true"
                                  className="h-3 w-3"
                                />
                                Visitor accessible
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-sm text-[var(--color-muted)]">
                            {location.buildingName || 'No building'}
                            {location.category
                              ? ` - ${location.category}`
                              : ''}
                          </p>
                          {location.description ? (
                            <p className="mt-1 text-sm text-[var(--color-muted)]">
                              {location.description}
                            </p>
                          ) : null}
                          <p className="mt-2 flex items-start gap-2 text-sm text-[var(--color-muted)]">
                            <MapPin
                              aria-hidden="true"
                              className="mt-0.5 h-4 w-4 shrink-0"
                            />
                            <span>{formatCoordinates(location)}</span>
                          </p>
                          <div className="mt-4 flex flex-wrap gap-2">
                            <button
                              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
                              onClick={() => startEdit(location)}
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
                                setConfirmDeleteId(location.id);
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
                          {confirmDeleteId === location.id ? (
                            <div className="mt-3 rounded-lg border border-[var(--color-error)] p-3">
                              <p className="text-sm">
                                {isCategoryMode
                                  ? 'Delete this essential place?'
                                  : 'Delete this location?'}
                              </p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                  className="min-h-10 rounded-md bg-[var(--color-error)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
                                  disabled={deletingId === location.id}
                                  onClick={() => void handleDelete(
                                    location.id,
                                  )}
                                  type="button"
                                >
                                  {deletingId === location.id
                                    ? 'Deleting...'
                                    : isCategoryMode
                                      ? 'Delete essential place'
                                      : 'Delete location'}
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
                  {editingId
                    ? isCategoryMode
                      ? 'Edit essential place'
                      : 'Edit location'
                    : isCategoryMode
                      ? 'Add an essential place'
                      : 'Add a location'}
                </h2>
              </div>

              {!isLoading && buildings.length === 0 ? (
                <div className="mt-4 grid gap-3 text-sm text-[var(--color-muted)]">
                  <p>
                    {isCategoryMode
                      ? 'Add a building before adding essential places.'
                      : 'Add a building before adding locations.'}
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
                    htmlFor="location-building"
                  >
                    Building
                    <OptionMenuSelect
                      id="location-building"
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
                    htmlFor="location-name"
                  >
                    {isCategoryMode ? 'Place name' : 'Location name'}
                    <input
                      autoComplete="off"
                      id="location-name"
                      maxLength={120}
                      onChange={(event) => setName(event.target.value)}
                      required
                      value={name}
                    />
                  </label>

                  {options ? (
                    <label
                      className="admin-login-field"
                      htmlFor="location-category"
                    >
                      Category
                      <OptionMenuSelect
                        id="location-category"
                        onChange={(event) => setCategory(
                          event.target.value,
                        )}
                        required
                        value={category}
                      >
                        <option value="">Choose a category</option>
                        {options.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </OptionMenuSelect>
                    </label>
                  ) : (
                    <label
                      className="admin-login-field"
                      htmlFor="location-category"
                    >
                      Category (optional)
                      <input
                        autoComplete="off"
                        id="location-category"
                        maxLength={80}
                        onChange={(event) => setCategory(event.target.value)}
                        placeholder="For example, Laboratory or Office"
                        value={category}
                      />
                    </label>
                  )}

                  <label
                    className="admin-login-field"
                    htmlFor="location-description"
                  >
                    Description
                    <textarea
                      id="location-description"
                      maxLength={2000}
                      onChange={(event) => setDescription(
                        event.target.value,
                      )}
                      placeholder="What this place is used for"
                      rows={3}
                      value={description}
                    />
                  </label>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label
                      className="admin-login-field"
                      htmlFor="location-lat"
                    >
                      Latitude
                      <input
                        autoComplete="off"
                        id="location-lat"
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
                      htmlFor="location-lng"
                    >
                      Longitude
                      <input
                        autoComplete="off"
                        id="location-lng"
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

                  <label
                    className="flex items-start gap-3 text-sm font-medium"
                    htmlFor="location-visitor-accessible"
                  >
                    <input
                      checked={visitorAccessible}
                      className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]"
                      id="location-visitor-accessible"
                      onChange={(event) => setVisitorAccessible(
                        event.target.checked,
                      )}
                      type="checkbox"
                    />
                    <span>
                      Visitor accessible
                      <span className="block text-xs font-normal text-[var(--color-muted)]">
                        Saves this location for visitor access when guest
                        access launches.
                      </span>
                    </span>
                  </label>

                  <PlacePhotoField
                    kind="locations"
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
                      <MapPin aria-hidden="true" className="h-4 w-4" />
                      {isSaving
                        ? 'Saving...'
                        : editingId
                          ? 'Save changes'
                          : isCategoryMode
                            ? 'Add essential place'
                            : 'Add location'}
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
