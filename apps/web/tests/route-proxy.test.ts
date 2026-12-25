// @vitest-environment node
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    getSession: vi.fn(),
  };
});

vi.mock('@/lib/auth/session', () => {
  return {
    getSession: mocks.getSession,
  };
});

import {
  POST as postRoute,
  ROUTE_RATE_LIMIT,
  ROUTE_RATE_WINDOW_MS,
} from '@/app/api/route/route';
import {
  checkRateLimit,
} from '@/lib/api/rate-limit';

const schoolId = '11111111-1111-4111-8111-111111111111';
const studentId = 'route-student-1';
const fetchMock = vi.fn();
const routeBody = {
  origin: {
    lat: 7.806,
    lng: 5.494,
  },
  destination: {
    lat: 7.806,
    lng: 5.495,
  },
};

function sessionFor() {
  return {
    user: {
      id: studentId,
      email: 'student@example.com',
      role: 'student',
      schoolId,
      facultyId: null,
      departmentId: null,
      level: 300,
      mustChangePassword: false,
      provider: 'supabase',
      enrollmentStatus: 'accepted',
    },
    redirectTo: '/home',
  };
}

function requestWith(body: unknown): Request {
  return new Request('http://localhost/api/route', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

function orsSuccess() {
  return Response.json({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: [
            [
              5.494,
              7.806,
            ],
            [
              5.495,
              7.806,
            ],
          ],
        },
      },
    ],
  });
}

function osrmSuccess() {
  return Response.json({
    code: 'Ok',
    routes: [
      {
        geometry: {
          coordinates: [
            [
              5.494,
              7.806,
            ],
            [
              5.495,
              7.806,
            ],
          ],
        },
      },
    ],
  });
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(sessionFor());
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.OPENROUTE_SERVICE_API_KEY = 'ors_test_key';
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('walking route proxy', () => {
  it('requires a signed-in student session', async () => {
    mocks.getSession.mockResolvedValue(null);

    const response = await postRoute(requestWith(routeBody));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects roles other than student', async () => {
    mocks.getSession.mockResolvedValue({
      ...sessionFor(),
      user: {
        ...sessionFor().user,
        role: 'school',
      },
    });

    const response = await postRoute(requestWith(routeBody));

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 503 when the routing key is missing', async () => {
    delete process.env.OPENROUTE_SERVICE_API_KEY;

    const response = await postRoute(requestWith(routeBody));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(503);
    expect(body.error.code).toBe('ROUTING_NOT_CONFIGURED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('validates coordinates before calling the provider', async () => {
    const invalid = await postRoute(requestWith({
      origin: {
        lat: 120,
        lng: 5.494,
      },
      destination: routeBody.destination,
    }));
    const missing = await postRoute(requestWith({
      origin: routeBody.origin,
    }));

    expect(invalid.status).toBe(400);
    expect(missing.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('proxies an OpenRouteService walking route without caching', async () => {
    fetchMock.mockResolvedValue(orsSuccess());

    const response = await postRoute(requestWith(routeBody));
    const body = (await response.json()) as {
      coordinates: Array<[number, number]>;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body.coordinates).toEqual([
      [
        7.806,
        5.494,
      ],
      [
        7.806,
        5.495,
      ],
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const call = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    const init = call[1];
    const sentBody = JSON.parse(String(init.body)) as {
      coordinates: Array<[number, number]>;
    };

    expect(call[0]).toContain('/v2/directions/foot-walking/geojson');
    expect(init.method).toBe('POST');
    expect(init.cache).toBe('no-store');
    expect(init.headers).toMatchObject({
      Authorization: 'ors_test_key',
    });
    expect(sentBody.coordinates).toEqual([
      [
        5.494,
        7.806,
      ],
      [
        5.495,
        7.806,
      ],
    ]);
  });

  it('uses the public OSRM walking fallback in local development', async () => {
    delete process.env.OPENROUTE_SERVICE_API_KEY;
    vi.stubEnv('NODE_ENV', 'development');
    fetchMock.mockResolvedValue(osrmSuccess());

    const response = await postRoute(requestWith(routeBody));
    const body = (await response.json()) as {
      coordinates: Array<[number, number]>;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body.coordinates).toEqual([
      [
        7.806,
        5.494,
      ],
      [
        7.806,
        5.495,
      ],
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const call = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];

    expect(call[0]).toBe(
      'https://router.project-osrm.org/route/v1/foot/'
      + '5.494,7.806;5.495,7.806'
      + '?overview=full&geometries=geojson',
    );
    expect(call[1].method).toBe('GET');
    expect(call[1].cache).toBe('no-store');
  });

  it('returns 502 when the routing provider rejects the request', async () => {
    fetchMock.mockResolvedValue(new Response(null, {
      status: 500,
    }));

    const response = await postRoute(requestWith(routeBody));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(502);
    expect(body.error.code).toBe('ROUTING_FAILED');
  });

  it('returns 503 when the routing provider cannot be reached', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    const response = await postRoute(requestWith(routeBody));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(503);
    expect(body.error.code).toBe('ROUTING_UNAVAILABLE');
  });

  it('limits route requests per student', async () => {
    for (let count = 0; count < ROUTE_RATE_LIMIT; count += 1) {
      checkRateLimit(
        'route',
        studentId,
        ROUTE_RATE_LIMIT,
        ROUTE_RATE_WINDOW_MS,
      );
    }

    const response = await postRoute(requestWith(routeBody));
    const retryAfter = Number(response.headers.get('Retry-After'));

    expect(response.status).toBe(429);
    expect(retryAfter).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
