// @vitest-environment node
import {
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
  GET as getGuestPlace,
} from '@/app/api/guest/places/[id]/route';
import {
  GET as getGuestPlaces,
} from '@/app/api/guest/places/route';
import {
  GET as getStudentPlace,
} from '@/app/api/student/places/[id]/route';
import {
  GET as getStudentPlaces,
} from '@/app/api/student/places/route';
import {
  checkRateLimit,
} from '@/lib/api/rate-limit';

type FetchCall = [
  string,
  RequestInit | undefined,
];

const fetchMock = vi.fn();

const schoolId = '11111111-1111-4111-8111-111111111111';
const otherSchoolId = '99999999-9999-4999-8999-999999999999';
const buildingId = '22222222-2222-4222-8222-222222222222';
const visitorLocationId = '33333333-3333-4333-8333-333333333333';
const privateLocationId = '44444444-4444-4444-8444-444444444444';
const indoorPlaceId = '55555555-5555-4555-8555-555555555555';
const unknownId = '66666666-6666-4666-8666-666666666666';
const studentId = 'student-1';

const buildingRow = {
  id: buildingId,
  school_id: schoolId,
  name: 'Main Building',
  description: 'Central campus building',
  photo_url: null,
  lat: 7.806,
  lng: 5.495,
  opening_hours: 'Mon-Fri 8am-4pm',
};

const visitorLocationRow = {
  id: visitorLocationId,
  school_id: schoolId,
  building_id: buildingId,
  name: 'Central Library',
  category: 'Library',
  description: 'Reading rooms and archives',
  photo_url: null,
  lat: 7.806,
  lng: 5.495,
  visitor_accessible: true,
};

const privateLocationRow = {
  id: privateLocationId,
  school_id: schoolId,
  building_id: buildingId,
  name: 'Exams Office',
  category: 'Office',
  description: 'Student records',
  photo_url: null,
  lat: null,
  lng: null,
  visitor_accessible: false,
};

const indoorPlaceRow = {
  id: indoorPlaceId,
  school_id: schoolId,
  building_id: buildingId,
  floor: 'Ground floor',
  name: 'Room B12',
  type: 'Classroom',
  description: 'MTH 101 classroom',
  photo_url: null,
};

function sessionFor(overrides: Record<string, unknown> = {
}) {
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
      ...overrides,
    },
    redirectTo: '/home',
  };
}

function routeContext(id: string) {
  return {
    params: Promise.resolve({
      id,
    }),
  };
}

function callUrl(index: number): URL {
  const call = fetchMock.mock.calls[index] as FetchCall;

  return new URL(call[0]);
}

function callInit(index: number): RequestInit | undefined {
  const call = fetchMock.mock.calls[index] as FetchCall;

  return call[1];
}

let guestAddressCounter = 0;

function guestRequest(
  path: string,
  address?: string,
): Request {
  guestAddressCounter += 1;

  return new Request(`http://localhost${path}`, {
    headers: {
      'x-real-ip': address ?? `203.0.113.${guestAddressCounter}`,
    },
  });
}

function studentRequest(path: string): Request {
  return new Request(`http://localhost${path}`);
}

function mockTablesSuccess() {
  fetchMock.mockImplementation((input: string) => {
    const url = new URL(input);

    if (url.pathname.endsWith('/rest/v1/buildings')) {
      return Promise.resolve(Response.json([
        buildingRow,
      ]));
    }

    if (url.pathname.endsWith('/rest/v1/locations')) {
      const visitorOnly = url.searchParams.get('visitor_accessible')
        === 'eq.true';

      return Promise.resolve(Response.json(
        visitorOnly
          ? [
            visitorLocationRow,
          ]
          : [
            visitorLocationRow,
            privateLocationRow,
          ],
      ));
    }

    if (url.pathname.endsWith('/rest/v1/indoor_places')) {
      return Promise.resolve(Response.json([
        indoorPlaceRow,
      ]));
    }

    return Promise.resolve(new Response('not found', {
      status: 404,
    }));
  });
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(sessionFor());
  fetchMock.mockReset();
  mockTablesSuccess();
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('student places list route', () => {
  it('requires a signed-in student session', async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await getStudentPlaces();

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects roles other than student', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'school',
    }));
    const response = await getStudentPlaces();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN_ROLE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a session that still needs a password change', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      mustChangePassword: true,
    }));
    const response = await getStudentPlaces();

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a student without a school scope', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      schoolId: null,
    }));
    const response = await getStudentPlaces();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN_SCOPE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports missing Supabase configuration', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;

    const response = await getStudentPlaces();

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns only the signed-in student school places', async () => {
    const response = await getStudentPlaces();
    const body = (await response.json()) as {
      places: Array<{
        id: string;
        kind: string;
        visitorAccessible: boolean;
      }>;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body.places).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    for (let index = 0; index < 3; index += 1) {
      const url = callUrl(index);
      const init = callInit(index);

      expect(url.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
      expect(url.searchParams.get('school_id')).not.toContain(
        otherSchoolId,
      );
      expect(init?.cache).toBe('no-store');
      expect(init?.headers).toMatchObject({
        apikey: 'sb_secret_test',
        Authorization: 'Bearer sb_secret_test',
      });
    }

    const building = body.places.find((place) => {
      return place.id === buildingId;
    });

    expect(building?.kind).toBe('building');
    expect(building?.visitorAccessible).toBe(true);
  });

  it('returns 502 when the places query fails', async () => {
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response(null, {
        status: 500,
      }));
    });

    const response = await getStudentPlaces();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(502);
    expect(body.error.code).toBe('PLACES_QUERY_FAILED');
  });

  it('returns 503 when the places service cannot be reached', async () => {
    fetchMock.mockImplementation(() => {
      return Promise.reject(new Error('network down'));
    });

    const response = await getStudentPlaces();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(503);
    expect(body.error.code).toBe('PLACES_UNAVAILABLE');
  });
});

describe('student place detail route', () => {
  it('returns a building with its rooms and indoor places', async () => {
    const response = await getStudentPlace(
      studentRequest(`/api/student/places/${buildingId}`),
      routeContext(buildingId),
    );
    const body = (await response.json()) as {
      detail: {
        place: {
          id: string;
        };
        locations: Array<{
          id: string;
        }>;
        indoorPlaces: Array<{
          id: string;
        }>;
      };
    };

    expect(response.status).toBe(200);
    expect(body.detail.place.id).toBe(buildingId);
    expect(body.detail.locations.map((location) => {
      return location.id;
    })).toEqual([
      visitorLocationId,
      privateLocationId,
    ]);
    expect(body.detail.indoorPlaces.map((indoorPlace) => {
      return indoorPlace.id;
    })).toEqual([
      indoorPlaceId,
    ]);
    expect(fetchMock).toHaveBeenCalled();
    expect(callUrl(0).searchParams.get('school_id')).toBe(
      `eq.${schoolId}`,
    );
  });

  it('returns a room with its sibling rooms', async () => {
    const response = await getStudentPlace(
      studentRequest(`/api/student/places/${visitorLocationId}`),
      routeContext(visitorLocationId),
    );
    const body = (await response.json()) as {
      detail: {
        place: {
          id: string;
          kind: string;
          visitorAccessible: boolean;
        };
        locations: Array<{
          id: string;
        }>;
      };
    };

    expect(response.status).toBe(200);
    expect(body.detail.place.kind).toBe('location');
    expect(body.detail.place.visitorAccessible).toBe(true);
    expect(body.detail.locations.map((location) => {
      return location.id;
    })).toEqual([
      privateLocationId,
    ]);
  });

  it('returns 404 for an invalid or unknown place id', async () => {
    const invalid = await getStudentPlace(
      studentRequest('/api/student/places/not-a-uuid'),
      routeContext('not-a-uuid'),
    );

    expect(invalid.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();

    const unknown = await getStudentPlace(
      studentRequest(`/api/student/places/${unknownId}`),
      routeContext(unknownId),
    );

    expect(unknown.status).toBe(404);
  });
});

describe('guest places routes', () => {
  it('requires a valid school_id', async () => {
    const missing = await getGuestPlaces(
      guestRequest('/api/guest/places'),
    );
    const invalid = await getGuestPlaces(
      guestRequest('/api/guest/places?school_id=not-a-uuid'),
    );

    expect(missing.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns only visitor-accessible locations for the school', async () => {
    const response = await getGuestPlaces(
      guestRequest(`/api/guest/places?school_id=${schoolId}`),
    );
    const body = (await response.json()) as {
      places: Array<{
        id: string;
        kind: string;
        visitorAccessible: boolean;
      }>;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body.places).toHaveLength(1);
    expect(body.places[0]?.id).toBe(visitorLocationId);
    expect(body.places[0]?.kind).toBe('location');
    expect(body.places[0]?.visitorAccessible).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const locationUrl = callUrl(1);

    expect(locationUrl.pathname).toContain('/rest/v1/locations');
    expect(locationUrl.searchParams.get('school_id')).toBe(
      `eq.${schoolId}`,
    );
    expect(locationUrl.searchParams.get('visitor_accessible')).toBe(
      'eq.true',
    );
  });

  it('returns a visitor-accessible location detail only', async () => {
    const visitor = await getGuestPlace(
      guestRequest(
        `/api/guest/places/${visitorLocationId}?school_id=${schoolId}`,
      ),
      routeContext(visitorLocationId),
    );
    const visitorBody = (await visitor.json()) as {
      detail: {
        place: {
          id: string;
          visitorAccessible: boolean;
        };
        locations: unknown[];
        indoorPlaces: unknown[];
      };
    };

    expect(visitor.status).toBe(200);
    expect(visitorBody.detail.place.id).toBe(visitorLocationId);
    expect(visitorBody.detail.place.visitorAccessible).toBe(true);
    expect(visitorBody.detail.locations).toEqual([]);
    expect(visitorBody.detail.indoorPlaces).toEqual([]);

    const privateLocation = await getGuestPlace(
      guestRequest(
        `/api/guest/places/${privateLocationId}?school_id=${schoolId}`,
      ),
      routeContext(privateLocationId),
    );
    const building = await getGuestPlace(
      guestRequest(
        `/api/guest/places/${buildingId}?school_id=${schoolId}`,
      ),
      routeContext(buildingId),
    );

    expect(privateLocation.status).toBe(404);
    expect(building.status).toBe(404);
  });

  it('returns 429 with Retry-After when the guest limit is reached', async () => {
    const address = '198.51.100.77';

    for (let count = 0; count < 60; count += 1) {
      checkRateLimit(
        'guest-places',
        address,
        60,
        10 * 60 * 1000,
      );
    }

    fetchMock.mockClear();

    const response = await getGuestPlaces(
      guestRequest(
        `/api/guest/places?school_id=${schoolId}`,
        address,
      ),
    );
    const retryAfter = Number(response.headers.get('Retry-After'));

    expect(response.status).toBe(429);
    expect(retryAfter).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports missing Supabase configuration after validation', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;

    const response = await getGuestPlaces(
      guestRequest(`/api/guest/places?school_id=${schoolId}`),
    );

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
