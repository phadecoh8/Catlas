import type {
  StudentPlace,
} from './place-data';

export type StudentPlacesResult =
  | {
    ok: true;
    places: StudentPlace[];
  }
  | {
    ok: false;
    message: string;
  };

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  return value as UnknownRecord;
}

function readErrorMessage(payload: unknown): string | null {
  const root = asRecord(payload);
  const error = asRecord(root?.error);
  const message = error?.message;

  if (typeof message !== 'string' || message.trim().length === 0) {
    return null;
  }

  return message;
}

function readPlaces(payload: unknown): StudentPlace[] | null {
  const root = asRecord(payload);

  if (!root || !Array.isArray(root.places)) {
    return null;
  }

  return root.places as StudentPlace[];
}

async function fetchPlacesFromUrl(
  url: string,
): Promise<StudentPlacesResult> {
  let response: Response;

  try {
    response = await fetch(url, {
      cache: 'no-store',
    });
  } catch {
    return {
      ok: false,
      message:
        'Campus places are unavailable right now. Check your connection and try again.',
    };
  }

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    return {
      ok: false,
      message: readErrorMessage(payload)
        ?? 'We could not load campus places. Please try again.',
    };
  }

  const places = readPlaces(payload);

  if (!places) {
    return {
      ok: false,
      message: 'We could not read campus places. Please try again.',
    };
  }

  return {
    ok: true,
    places,
  };
}

export function fetchStudentPlaces(): Promise<StudentPlacesResult> {
  return fetchPlacesFromUrl('/api/student/places');
}

export function fetchGuestPlaces(
  schoolId: string,
): Promise<StudentPlacesResult> {
  const trimmedSchoolId = schoolId.trim();

  if (!trimmedSchoolId) {
    return Promise.resolve({
      ok: false,
      message: 'Choose a school to view visitor places.',
    });
  }

  return fetchPlacesFromUrl(
    `/api/guest/places?school_id=${encodeURIComponent(trimmedSchoolId)}`,
  );
}

