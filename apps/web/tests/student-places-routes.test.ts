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
  GET as getStudentPlace,
} from '@/app/api/student/places/[id]/route';
import {
  GET as getStudentPlaces,
} from '@/app/api/student/places/route';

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
      enrollmentStatus: 'accepted',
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

