import {
  adminRestHeaders,
} from '@/lib/admin/places';
import type {
  SupabaseConfig,
} from '@/lib/supabase/config';
import {
  buildStudentPlaces,
  placeDetails,
} from '@/lib/student/place-data';
import {
  loadStudentPlaces,
} from '@/lib/student/places';

export type StudentBookmark = {
  placeId: string;
  name: string;
  details: string;
  href: string;
  photoUrl: string | null;
  createdAt: string;
};

export type BookmarksLoadResult =
  | {
    ok: true;
    bookmarks: StudentBookmark[];
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  };

type BookmarkRow = {
  location_id: string;
  created_at: string;
};

async function fetchBookmarkRows(
  config: SupabaseConfig,
  schoolId: string,
  userId: string,
): Promise<
  | {
    ok: true;
    rows: BookmarkRow[];
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  }
> {
  const params = new URLSearchParams({
    select: 'location_id,created_at',
    school_id: `eq.${schoolId}`,
    user_id: `eq.${userId}`,
    order: 'created_at.desc,location_id.asc',
    limit: '200',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/bookmarks?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return {
      ok: false,
      error: 'unavailable',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: 'query_failed',
    };
  }

  return {
    ok: true,
    rows: (await response.json()) as BookmarkRow[],
  };
}

export async function loadStudentBookmarks(
  config: SupabaseConfig,
  schoolId: string,
  userId: string,
): Promise<BookmarksLoadResult> {
  const rowsResult = await fetchBookmarkRows(config, schoolId, userId);

  if (!rowsResult.ok) {
    return rowsResult;
  }

  if (rowsResult.rows.length === 0) {
    return {
      ok: true,
      bookmarks: [],
    };
  }

  const placesResult = await loadStudentPlaces(config, schoolId);

  if (!placesResult.ok) {
    return placesResult;
  }

  const places = buildStudentPlaces(
    placesResult.data.buildings,
    placesResult.data.locations,
  );
  const placesById = new Map(
    places.map((place) => {
      return [
        place.id,
        place,
      ];
    }),
  );
  const bookmarks: StudentBookmark[] = [];

  for (const row of rowsResult.rows) {
    const place = placesById.get(row.location_id);

    if (!place) {
      continue;
    }

    bookmarks.push({
      placeId: place.id,
      name: place.name,
      details: placeDetails(place),
      href: `/location/${place.id}`,
      photoUrl: place.photoUrl,
      createdAt: row.created_at,
    });
  }

  return {
    ok: true,
    bookmarks,
  };
}

export async function loadBookmarkIds(
  config: SupabaseConfig,
  schoolId: string,
  userId: string,
): Promise<
  | {
    ok: true;
    ids: Set<string>;
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  }
> {
  const result = await fetchBookmarkRows(config, schoolId, userId);

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    ids: new Set(result.rows.map((row) => {
      return row.location_id;
    })),
  };
}
