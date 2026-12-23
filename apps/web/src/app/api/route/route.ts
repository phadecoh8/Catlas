import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  checkRateLimit,
} from '@/lib/api/rate-limit';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';

export const dynamic = 'force-dynamic';

export const ROUTE_RATE_LIMIT = 30;
export const ROUTE_RATE_WINDOW_MS = 10 * 60 * 1000;

const OPENROUTE_SERVICE_URL =
  'https://api.openrouteservice.org/v2/directions/foot-walking/geojson';

export const OSRM_PUBLIC_ROUTE_URL =
  'https://router.project-osrm.org/route/v1/foot';

const coordinateSchema = z.object({
  lat: z.number()
    .min(-90)
    .max(90),
  lng: z.number()
    .min(-180)
    .max(180),
});

const routeRequestSchema = z.object({
  origin: coordinateSchema,
  destination: coordinateSchema,
});

type CoordinateTuple = [
  number,
  number,
];

function readCoordinateList(
  coordinates: unknown,
): CoordinateTuple[] | null {
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return null;
  }

  const route: CoordinateTuple[] = [];

  for (const point of coordinates) {
    if (!Array.isArray(point) || point.length < 2) {
      return null;
    }

    const lng = point[0];
    const lat = point[1];

    if (
      typeof lat !== 'number'
      || typeof lng !== 'number'
      || !Number.isFinite(lat)
      || !Number.isFinite(lng)
      || lat < -90
      || lat > 90
      || lng < -180
      || lng > 180
    ) {
      return null;
    }

    route.push([
      lat,
      lng,
    ]);
  }

  return route;
}

export function readRouteCoordinates(
  payload: unknown,
): CoordinateTuple[] | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const root = payload as {
    features?: unknown;
  };
  const features = root.features;

  if (!Array.isArray(features) || features.length === 0) {
    return null;
  }

  const first = features[0] as {
    geometry?: {
      coordinates?: unknown;
    };
  };

  return readCoordinateList(first?.geometry?.coordinates);
}

export function readOsmRouteCoordinates(
  payload: unknown,
): CoordinateTuple[] | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const root = payload as {
    code?: unknown;
    routes?: unknown;
  };

  if (root.code !== 'Ok') {
    return null;
  }

  if (!Array.isArray(root.routes) || root.routes.length === 0) {
    return null;
  }

  const first = root.routes[0] as {
    geometry?: {
      coordinates?: unknown;
    };
  };

  return readCoordinateList(first?.geometry?.coordinates);
}

type RoutingProvider =
  | {
    kind: 'openrouteservice';
    key: string;
  }
  | {
    kind: 'osrm';
  };

function getRoutingProvider(): RoutingProvider | null {
  const key = process.env.OPENROUTE_SERVICE_API_KEY?.trim();

  if (key) {
    return {
      kind: 'openrouteservice',
      key,
    };
  }

  if (process.env.NODE_ENV === 'development') {
    return {
      kind: 'osrm',
    };
  }

  return null;
}

export async function POST(request: Request) {
  const access = await requireStudentApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const limit = checkRateLimit(
    'route',
    access.userId,
    ROUTE_RATE_LIMIT,
    ROUTE_RATE_WINDOW_MS,
  );

  if (limit.limited) {
    const response = apiError(
      429,
      'RATE_LIMITED',
      'Too many route requests. Wait a moment and try again.',
    );

    response.headers.set(
      'Retry-After',
      String(limit.retryAfterSeconds),
    );

    return response;
  }

  const provider = getRoutingProvider();

  if (!provider) {
    return apiError(
      503,
      'ROUTING_NOT_CONFIGURED',
      'Walking routes are not configured yet.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the start and destination coordinates and try again.',
    );
  }

  const parsed = routeRequestSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the start and destination coordinates and try again.',
    );
  }

  const {
    origin,
    destination,
  } = parsed.data;
  let upstream: Response;

  try {
    if (provider.kind === 'openrouteservice') {
      upstream = await fetch(OPENROUTE_SERVICE_URL, {
        method: 'POST',
        headers: {
          Authorization: provider.key,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          coordinates: [
            [
              origin.lng,
              origin.lat,
            ],
            [
              destination.lng,
              destination.lat,
            ],
          ],
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      });
    } else {
      const osrmUrl =
        `${OSRM_PUBLIC_ROUTE_URL}/${origin.lng},${origin.lat};`
        + `${destination.lng},${destination.lat}`
        + '?overview=full&geometries=geojson';

      upstream = await fetch(osrmUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      });
    }
  } catch {
    return apiError(
      503,
      'ROUTING_UNAVAILABLE',
      'Walking routes are unavailable right now. Try again shortly.',
    );
  }

  if (!upstream.ok) {
    return apiError(
      502,
      'ROUTING_FAILED',
      'We could not find a walking route right now.',
    );
  }

  let data: unknown;

  try {
    data = await upstream.json();
  } catch {
    return apiError(
      502,
      'ROUTING_FAILED',
      'We could not read the walking route right now.',
    );
  }

  const coordinates = provider.kind === 'openrouteservice'
    ? readRouteCoordinates(data)
    : readOsmRouteCoordinates(data);

  if (!coordinates) {
    return apiError(
      502,
      'ROUTING_FAILED',
      'We could not read the walking route right now.',
    );
  }

  return Response.json(
    {
      coordinates,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
