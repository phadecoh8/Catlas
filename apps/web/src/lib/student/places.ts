import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  z,
} from 'zod';
import type {
  SupabaseConfig,
} from '@/lib/supabase/config';
import {
  buildStudentPlaces,
  type StudentBuilding,
  type StudentIndoorPlace,
  type StudentLocation,
  type StudentPlace,
  type StudentPlaceDetail,
  type StudentPlacesData,
} from './place-data';

export const placeIdSchema = z.string()
  .uuid();

export type StudentPlacesLoadResult =
  | {
    ok: true;
    data: StudentPlacesData;
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  };

export type StudentPlaceDetailResult =
  | {
    ok: true;
    detail: StudentPlaceDetail;
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  }
  | {
    ok: false;
    error: 'not_found';
  };

export type CampusCoordinatesLoadResult =
  | {
    ok: true;
    coordinates: Array<{
      lat: number;
      lng: number;
    }>;
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  };

type BuildingRow = {
  id: string;
  name: string;
  description: string | null;
  photo_url: string | null;
  lat: number | null;
  lng: number | null;
  opening_hours: string | null;
};

type LocationRow = {
  id: string;
  building_id: string;
  name: string;
  category: string | null;
  description: string | null;
  photo_url: string | null;
  lat: number | null;
  lng: number | null;
  visitor_accessible: boolean | null;
};

type IndoorPlaceRow = {
  id: string;
  building_id: string;
  floor: string;
  name: string;
  type: string | null;
  description: string | null;
  photo_url: string | null;
};

const BUILDING_SELECT =
  'id,name,description,photo_url,lat,lng,opening_hours';
const LOCATION_SELECT =
  'id,building_id,name,category,description,photo_url,lat,lng,' +
  'visitor_accessible';
const INDOOR_PLACE_SELECT =
  'id,building_id,floor,name,type,description,photo_url';

function cleanText(value: string | null | undefined): string {
  return value?.trim() ?? '';
}

function mapBuilding(row: BuildingRow): StudentBuilding {
  return {
    id: row.id,
    name: row.name,
    description: cleanText(row.description),
    photoUrl: row.photo_url,
    lat: row.lat,
    lng: row.lng,
    openingHours: cleanText(row.opening_hours),
  };
}

function mapLocation(
  row: LocationRow,
  buildingsById: Map<string, StudentBuilding>,
): StudentLocation {
  const building = buildingsById.get(row.building_id);

  return {
    id: row.id,
    buildingId: row.building_id,
    buildingName: building?.name ?? '',
    name: row.name,
    category: cleanText(row.category),
    description: cleanText(row.description),
    photoUrl: row.photo_url,
    lat: row.lat,
    lng: row.lng,
    openingHours: building?.openingHours ?? '',
    visitorAccessible: row.visitor_accessible === true,
  };
}

function mapIndoorPlace(row: IndoorPlaceRow): StudentIndoorPlace {
  return {
    id: row.id,
    buildingId: row.building_id,
    floor: cleanText(row.floor),
    name: row.name,
    type: cleanText(row.type),
    description: cleanText(row.description),
    photoUrl: row.photo_url,
  };
}

async function fetchTableRows<T>(
  config: SupabaseConfig,
  path: string,
  params: URLSearchParams,
): Promise<
  | {
    ok: true;
    rows: T[];
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  }
> {
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/${path}?${params.toString()}`,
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

  const rows = (await response.json()) as T[];

  return {
    ok: true,
    rows,
  };
}

function baseParams(select: string, schoolId: string): URLSearchParams {
  return new URLSearchParams({
    select,
    school_id: `eq.${schoolId}`,
    order: 'name.asc,id.asc',
    limit: '500',
  });
}

function indoorPlaceParams(
  select: string,
  schoolId: string,
): URLSearchParams {
  return new URLSearchParams({
    select,
    school_id: `eq.${schoolId}`,
    order: 'floor.asc,name.asc,id.asc',
    limit: '500',
  });
}

export async function loadStudentPlaces(
  config: SupabaseConfig,
  schoolId: string,
  options: {
    visitorOnly?: boolean;
  } = {
  },
): Promise<StudentPlacesLoadResult> {
  const visitorOnly = options.visitorOnly === true;
  const buildingParams = baseParams(BUILDING_SELECT, schoolId);
  const locationParams = baseParams(LOCATION_SELECT, schoolId);

  if (visitorOnly) {
    locationParams.set('visitor_accessible', 'eq.true');
  }

  const indoorPromise = visitorOnly
    ? Promise.resolve({
      ok: true as const,
      rows: [] as IndoorPlaceRow[],
    })
    : fetchTableRows<IndoorPlaceRow>(
      config,
      'indoor_places',
      indoorPlaceParams(INDOOR_PLACE_SELECT, schoolId),
    );
  const [
    buildingsResult,
    locationsResult,
    indoorPlacesResult,
  ] = await Promise.all([
    fetchTableRows<BuildingRow>(config, 'buildings', buildingParams),
    fetchTableRows<LocationRow>(config, 'locations', locationParams),
    indoorPromise,
  ]);

  if (!buildingsResult.ok) {
    return buildingsResult;
  }

  if (!locationsResult.ok) {
    return locationsResult;
  }

  if (!indoorPlacesResult.ok) {
    return indoorPlacesResult;
  }

  const buildings = buildingsResult.rows.map(mapBuilding);
  const buildingsById = new Map(
    buildings.map((building) => {
      return [
        building.id,
        building,
      ];
    }),
  );

  return {
    ok: true,
    data: {
      buildings,
      locations: locationsResult.rows.map((row) => {
        return mapLocation(row, buildingsById);
      }),
      indoorPlaces: indoorPlacesResult.rows.map(mapIndoorPlace),
    },
  };
}

export async function loadCampusCoordinates(
  config: SupabaseConfig,
  schoolId: string,
): Promise<CampusCoordinatesLoadResult> {
  const params = new URLSearchParams({
    select: 'lat,lng',
    school_id: `eq.${schoolId}`,
    limit: '500',
  });
  const result = await fetchTableRows<{
    lat: number | null;
    lng: number | null;
  }>(config, 'buildings', params);

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    coordinates: result.rows.flatMap((row) => {
      if (row.lat === null || row.lng === null) {
        return [];
      }

      return [
        {
          lat: row.lat,
          lng: row.lng,
        },
      ];
    }),
  };
}

function findPlace(
  building: StudentBuilding,
  locations: StudentLocation[],
  indoorPlaces: StudentIndoorPlace[],
): StudentPlaceDetail {
  const buildingLocations = locations.filter((location) => {
    return location.buildingId === building.id;
  });
  const buildingIndoorPlaces = indoorPlaces.filter((indoorPlace) => {
    return indoorPlace.buildingId === building.id;
  });
  const place = buildStudentPlaces(
    [
      building,
    ],
    buildingLocations,
  ).find((item) => {
    return item.kind === 'building' && item.id === building.id;
  });

  if (!place) {
    throw new Error('Building place could not be built.');
  }

  return {
    place,
    building,
    locations: buildingLocations,
    indoorPlaces: buildingIndoorPlaces,
  };
}

export async function loadStudentPlaceDetail(
  config: SupabaseConfig,
  schoolId: string,
  placeId: string,
  options: {
    visitorOnly?: boolean;
  } = {
  },
): Promise<StudentPlaceDetailResult> {
  const parsedId = placeIdSchema.safeParse(placeId);

  if (!parsedId.success) {
    return {
      ok: false,
      error: 'not_found',
    };
  }

  const visitorOnly = options.visitorOnly === true;
  const result = await loadStudentPlaces(config, schoolId, {
    visitorOnly,
  });

  if (!result.ok) {
    return result;
  }

  const {
    buildings, locations, indoorPlaces,
  } = result.data;

  if (visitorOnly) {
    const visitorLocation = locations.find((location) => {
      return location.id === parsedId.data;
    });

    if (!visitorLocation) {
      return {
        ok: false,
        error: 'not_found',
      };
    }

    const building = buildings.find((item) => {
      return item.id === visitorLocation.buildingId;
    });

    if (!building) {
      return {
        ok: false,
        error: 'not_found',
      };
    }

    const place = buildStudentPlaces(
      [],
      [
        visitorLocation,
      ],
    )[0];

    return {
      ok: true,
      detail: {
        place,
        building,
        locations: [],
        indoorPlaces: [],
      },
    };
  }

  const buildingById = buildings.find((building) => {
    return building.id === parsedId.data;
  });

  if (buildingById) {
    return {
      ok: true,
      detail: findPlace(buildingById, locations, indoorPlaces),
    };
  }

  const location = locations.find((item) => {
    return item.id === parsedId.data;
  });

  if (!location) {
    return {
      ok: false,
      error: 'not_found',
    };
  }

  const building = buildings.find((item) => {
    return item.id === location.buildingId;
  });

  if (!building) {
    return {
      ok: false,
      error: 'not_found',
    };
  }

  const place = buildStudentPlaces(
    [],
    [
      location,
    ],
  )[0];

  return {
    ok: true,
    detail: {
      place,
      building,
      locations: locations.filter((item) => {
        return item.buildingId === building.id
          && item.id !== location.id;
      }),
      indoorPlaces: indoorPlaces.filter((item) => {
        return item.buildingId === building.id;
      }),
    },
  };
}

export function studentPlacesFromData(
  data: StudentPlacesData,
  options: {
    visitorOnly?: boolean;
  } = {
  },
): StudentPlace[] {
  if (options.visitorOnly) {
    return buildStudentPlaces([], data.locations);
  }

  return buildStudentPlaces(data.buildings, data.locations);
}
