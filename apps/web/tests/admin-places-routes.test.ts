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
    writeAuditEntry: vi.fn(),
  };
});

vi.mock('@/lib/auth/session', () => {
  return {
    getSession: mocks.getSession,
  };
});

vi.mock('@/lib/audit/server', () => {
  return {
    writeAuditEntry: mocks.writeAuditEntry,
  };
});

import {
  GET as getBuildings,
  POST as createBuilding,
} from '@/app/api/admin/buildings/route';
import {
  DELETE as deleteBuilding,
  PATCH as updateBuilding,
} from '@/app/api/admin/buildings/[id]/route';
import {
  GET as getLocations,
  POST as createLocation,
} from '@/app/api/admin/locations/route';
import {
  DELETE as deleteLocation,
  PATCH as updateLocation,
} from '@/app/api/admin/locations/[id]/route';
import {
  GET as getIndoorPlaces,
  POST as createIndoorPlace,
} from '@/app/api/admin/indoor-places/route';
import {
  DELETE as deleteIndoorPlace,
  PATCH as updateIndoorPlace,
} from '@/app/api/admin/indoor-places/[id]/route';
import {
  POST as signUpload,
} from '@/app/api/admin/uploads/sign/route';
import {
  signCloudinaryParams,
} from '@/lib/cloudinary/server';

type FetchCall = [
  string,
  RequestInit | undefined,
];

const fetchMock = vi.fn();

const schoolId = '11111111-1111-4111-8111-111111111111';
const otherSchoolId = '99999999-9999-4999-8999-999999999999';
const buildingId = '44444444-4444-4444-8444-444444444444';
const locationId = '55555555-5555-4555-8555-555555555555';
const indoorPlaceId = '66666666-6666-4666-8666-666666666666';
const schoolAdminId = 'vc-11111-1111-4111-8111-111111111111';

const buildingRow = {
  id: buildingId,
  name: 'Test Building',
  description: null,
  photo_url: null,
  photo_public_id: null,
  lat: 7.1,
  lng: 5.5,
  opening_hours: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const locationRow = {
  id: locationId,
  building_id: buildingId,
  name: 'Test Room',
  category: 'Office',
  description: null,
  photo_url: null,
  photo_public_id: null,
  lat: null,
  lng: null,
  visitor_accessible: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const validBuildingBody = {
  name: 'Test Building',
  description: '',
  openingHours: '',
  photoUrl: null,
  photoPublicId: null,
  lat: 7.1,
  lng: 5.5,
};

const validLocationBody = {
  buildingId,
  name: 'Test Room',
  category: 'Office',
  description: '',
  photoUrl: null,
  photoPublicId: null,
  lat: null,
  lng: null,
  visitorAccessible: true,
};

const indoorPlaceRow = {
  id: indoorPlaceId,
  building_id: buildingId,
  floor: 'Ground floor',
  name: 'Room B12',
  type: 'Classroom',
  description: null,
  photo_url: null,
  photo_public_id: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const validIndoorPlaceBody = {
  buildingId,
  floor: 'Ground floor',
  name: 'Room B12',
  type: 'Classroom',
  description: '',
  photoUrl: null,
  photoPublicId: null,
};

function sessionFor(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: schoolAdminId,
      email: 'school@example.com',
      role: 'school',
      schoolId,
      facultyId: null,
      departmentId: null,
      level: null,
      mustChangePassword: false,
      provider: 'supabase',
      ...overrides,
    },
    redirectTo: '/admin/school',
  };
}

function jsonRequest(
  url: string,
  method: string,
  body: unknown,
) {
  return new Request(url, {
    method,
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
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

function callBody(index: number): Record<string, unknown> {
  const body = callInit(index)?.body;

  return JSON.parse(String(body)) as Record<string, unknown>;
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(sessionFor());
  mocks.writeAuditEntry.mockReset();
  mocks.writeAuditEntry.mockResolvedValue(true);
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.CLOUDINARY_CLOUD_NAME;
  delete process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  delete process.env.CLOUDINARY_API_KEY;
  delete process.env.CLOUDINARY_API_SECRET;
});

describe('admin buildings and locations access', () => {
  it('requires a signed-in user', async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await getBuildings();

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects roles other than the School', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'faculty',
    }));
    const response = await getBuildings();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN_ROLE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a School without a school scope', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      schoolId: null,
    }));
    const response = await getBuildings();

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks accounts that must change their password', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      mustChangePassword: true,
    }));
    const response = await getBuildings();

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('admin buildings route', () => {
  it('lists only buildings in the School school', async () => {
    fetchMock.mockResolvedValue(Response.json([buildingRow]));
    const response = await getBuildings();
    const url = callUrl(0);
    const body = (await response.json()) as {
      buildings: Array<{
        id: string;
        name: string;
      }>;
    };

    expect(response.status).toBe(200);
    expect(url.pathname).toBe('/rest/v1/buildings');
    expect(url.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(body.buildings).toHaveLength(1);
    expect(body.buildings[0].name).toBe('Test Building');
  });

  it('creates a building with the school id from the session', async () => {
    fetchMock.mockResolvedValue(
      Response.json([buildingRow], {
        status: 201,
      }),
    );
    const response = await createBuilding(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/buildings',
      'POST',
      {
        ...validBuildingBody,
        school_id: otherSchoolId,
      },
    ));
    const body = (await response.json()) as {
      building: {
        name: string;
      };
    };
    const stored = callBody(0);

    expect(response.status).toBe(201);
    expect(callInit(0)?.method).toBe('POST');
    expect(stored.school_id).toBe(schoolId);
    expect(stored.name).toBe('Test Building');
    expect(body.building.name).toBe('Test Building');
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: schoolAdminId,
      action: 'building.created',
      summary: 'Created building Test Building',
    });
  });

  it('rejects coordinates that are only half filled', async () => {
    const response = await createBuilding(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/buildings',
      'POST',
      {
        ...validBuildingBody,
        lng: null,
      },
    ));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a photo URL without its upload reference', async () => {
    const response = await createBuilding(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/buildings',
      'POST',
      {
        ...validBuildingBody,
        photoUrl: 'https://res.cloudinary.com/demo/image/upload/a.jpg',
      },
    ));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('updates a building in the School school only', async () => {
    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      const url = new URL(input);
      const method = init?.method ?? 'GET';

      if (method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: buildingId,
            name: 'Test Building',
            photo_public_id: null,
          },
        ]));
      }

      if (url.pathname === '/rest/v1/buildings') {
        return Promise.resolve(Response.json([
          {
            ...buildingRow,
            name: 'Updated Building',
          },
        ]));
      }

      return Promise.resolve(new Response(null, {
        status: 404,
      }));
    });
    const response = await updateBuilding(
      jsonRequest(
        `https://mycatlas.vercel.app/api/admin/buildings/${buildingId}`,
        'PATCH',
        {
          ...validBuildingBody,
          name: 'Updated Building',
        },
      ),
      routeContext(buildingId),
    );
    const body = (await response.json()) as {
      building: {
        name: string;
      };
    };
    const patchUrl = callUrl(1);

    expect(response.status).toBe(200);
    expect(callInit(1)?.method).toBe('PATCH');
    expect(patchUrl.searchParams.get('id')).toBe(`eq.${buildingId}`);
    expect(patchUrl.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(body.building.name).toBe('Updated Building');
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: schoolAdminId,
      action: 'building.updated',
      summary: 'Updated building Updated Building',
    });
  });

  it('returns 404 when updating a building outside the School school', async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    const response = await updateBuilding(
      jsonRequest(
        `https://mycatlas.vercel.app/api/admin/buildings/${buildingId}`,
        'PATCH',
        validBuildingBody,
      ),
      routeContext(buildingId),
    );
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(404);
    expect(body.error.code).toBe('BUILDING_NOT_FOUND');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('deletes a building in the School school only', async () => {
    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      const url = new URL(input);
      const method = init?.method ?? 'GET';

      if (url.pathname === '/rest/v1/buildings' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: buildingId,
            name: 'Test Building',
            photo_public_id: null,
          },
        ]));
      }

      if (url.pathname === '/rest/v1/locations' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            photo_public_id: null,
          },
        ]));
      }

      if (url.pathname === '/rest/v1/indoor_places' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            photo_public_id: null,
          },
        ]));
      }

      return Promise.resolve(Response.json([buildingRow]));
    });
    const response = await deleteBuilding(
      new Request(
        `https://mycatlas.vercel.app/api/admin/buildings/${buildingId}`,
        {
          method: 'DELETE',
        },
      ),
      routeContext(buildingId),
    );
    const body = (await response.json()) as {
      deletedId: string;
    };
    const deleteUrl = callUrl(3);

    expect(response.status).toBe(200);
    expect(callInit(3)?.method).toBe('DELETE');
    expect(deleteUrl.searchParams.get('id')).toBe(`eq.${buildingId}`);
    expect(deleteUrl.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(body.deletedId).toBe(buildingId);
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: schoolAdminId,
      action: 'building.deleted',
      summary: 'Deleted building Test Building',
    });
  });

  it('rejects a malformed building id', async () => {
    const response = await deleteBuilding(
      new Request('https://mycatlas.vercel.app/api/admin/buildings/nope', {
        method: 'DELETE',
      }),
      routeContext('nope'),
    );

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('admin locations route', () => {
  it('lists locations with their building names', async () => {
    fetchMock.mockResolvedValue(Response.json([
      {
        ...locationRow,
        buildings: {
          name: 'Test Building',
        },
      },
    ]));
    const response = await getLocations();
    const url = callUrl(0);
    const body = (await response.json()) as {
      locations: Array<{
        buildingName: string;
        visitorAccessible: boolean;
      }>;
    };

    expect(response.status).toBe(200);
    expect(url.pathname).toBe('/rest/v1/locations');
    expect(url.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(body.locations[0].buildingName).toBe('Test Building');
    expect(body.locations[0].visitorAccessible).toBe(true);
  });

  it('rejects a building from another school', async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    const response = await createLocation(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/locations',
      'POST',
      validLocationBody,
    ));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };
    const buildingUrl = callUrl(0);

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_BUILDING');
    expect(buildingUrl.pathname).toBe('/rest/v1/buildings');
    expect(buildingUrl.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('creates a location inside a building of the School school', async () => {
    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      const url = new URL(input);
      const method = init?.method ?? 'GET';

      if (url.pathname === '/rest/v1/buildings' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: buildingId,
            name: 'Test Building',
          },
        ]));
      }

      return Promise.resolve(Response.json([locationRow], {
        status: 201,
      }));
    });
    const response = await createLocation(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/locations',
      'POST',
      {
        ...validLocationBody,
        school_id: otherSchoolId,
      },
    ));
    const body = (await response.json()) as {
      location: {
        buildingName: string;
        visitorAccessible: boolean;
      };
    };
    const stored = callBody(1);

    expect(response.status).toBe(201);
    expect(stored.school_id).toBe(schoolId);
    expect(stored.building_id).toBe(buildingId);
    expect(body.location.buildingName).toBe('Test Building');
    expect(body.location.visitorAccessible).toBe(true);
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: schoolAdminId,
      action: 'location.created',
      summary: 'Created location Test Room',
    });
  });

  it('updates a location in the School school only', async () => {
    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      const url = new URL(input);
      const method = init?.method ?? 'GET';

      if (url.pathname === '/rest/v1/locations' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: locationId,
            name: 'Test Room',
            photo_public_id: null,
          },
        ]));
      }

      if (url.pathname === '/rest/v1/buildings' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: buildingId,
            name: 'Test Building',
          },
        ]));
      }

      return Promise.resolve(Response.json([
        {
          ...locationRow,
          name: 'Updated Room',
        },
      ]));
    });
    const response = await updateLocation(
      jsonRequest(
        `https://mycatlas.vercel.app/api/admin/locations/${locationId}`,
        'PATCH',
        {
          ...validLocationBody,
          name: 'Updated Room',
        },
      ),
      routeContext(locationId),
    );
    const body = (await response.json()) as {
      location: {
        name: string;
        buildingName: string;
      };
    };
    const patchUrl = callUrl(2);

    expect(response.status).toBe(200);
    expect(callInit(2)?.method).toBe('PATCH');
    expect(patchUrl.searchParams.get('id')).toBe(`eq.${locationId}`);
    expect(patchUrl.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(body.location.name).toBe('Updated Room');
    expect(body.location.buildingName).toBe('Test Building');
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: schoolAdminId,
      action: 'location.updated',
      summary: 'Updated location Updated Room',
    });
  });

  it('returns 404 when updating a location outside the School school', async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    const response = await updateLocation(
      jsonRequest(
        `https://mycatlas.vercel.app/api/admin/locations/${locationId}`,
        'PATCH',
        validLocationBody,
      ),
      routeContext(locationId),
    );

    expect(response.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('deletes a location in the School school only', async () => {
    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      const url = new URL(input);
      const method = init?.method ?? 'GET';

      if (url.pathname === '/rest/v1/locations' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: locationId,
            name: 'Test Room',
            photo_public_id: null,
          },
        ]));
      }

      return Promise.resolve(Response.json([locationRow]));
    });
    const response = await deleteLocation(
      new Request(
        `https://mycatlas.vercel.app/api/admin/locations/${locationId}`,
        {
          method: 'DELETE',
        },
      ),
      routeContext(locationId),
    );
    const body = (await response.json()) as {
      deletedId: string;
    };
    const deleteUrl = callUrl(1);

    expect(response.status).toBe(200);
    expect(callInit(1)?.method).toBe('DELETE');
    expect(deleteUrl.searchParams.get('id')).toBe(`eq.${locationId}`);
    expect(deleteUrl.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(body.deletedId).toBe(locationId);
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: schoolAdminId,
      action: 'location.deleted',
      summary: 'Deleted location Test Room',
    });
  });
});

describe('admin indoor places route', () => {
  it('lists indoor places with their building names in the School school', async () => {
    fetchMock.mockResolvedValue(Response.json([
      {
        ...indoorPlaceRow,
        buildings: {
          name: 'Test Building',
        },
      },
    ]));
    const response = await getIndoorPlaces();
    const url = callUrl(0);
    const body = (await response.json()) as {
      indoorPlaces: Array<{
        buildingName: string;
        floor: string;
        name: string;
      }>;
    };

    expect(response.status).toBe(200);
    expect(url.pathname).toBe('/rest/v1/indoor_places');
    expect(url.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(body.indoorPlaces[0].buildingName).toBe('Test Building');
    expect(body.indoorPlaces[0].floor).toBe('Ground floor');
    expect(body.indoorPlaces[0].name).toBe('Room B12');
  });

  it('rejects a building from another school', async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    const response = await createIndoorPlace(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/indoor-places',
      'POST',
      validIndoorPlaceBody,
    ));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };
    const buildingUrl = callUrl(0);

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_BUILDING');
    expect(buildingUrl.pathname).toBe('/rest/v1/buildings');
    expect(buildingUrl.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects a photo URL without its upload reference', async () => {
    const response = await createIndoorPlace(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/indoor-places',
      'POST',
      {
        ...validIndoorPlaceBody,
        photoUrl: 'https://res.cloudinary.com/demo/image/upload/a.jpg',
      },
    ));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates an indoor place inside a building of the School school', async () => {
    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      const url = new URL(input);
      const method = init?.method ?? 'GET';

      if (url.pathname === '/rest/v1/buildings' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: buildingId,
            name: 'Test Building',
          },
        ]));
      }

      return Promise.resolve(Response.json([indoorPlaceRow], {
        status: 201,
      }));
    });
    const response = await createIndoorPlace(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/indoor-places',
      'POST',
      {
        ...validIndoorPlaceBody,
        school_id: otherSchoolId,
      },
    ));
    const body = (await response.json()) as {
      indoorPlace: {
        buildingName: string;
        floor: string;
        name: string;
      };
    };
    const stored = callBody(1);

    expect(response.status).toBe(201);
    expect(stored.school_id).toBe(schoolId);
    expect(stored.building_id).toBe(buildingId);
    expect(stored.floor).toBe('Ground floor');
    expect(stored.name).toBe('Room B12');
    expect(body.indoorPlace.buildingName).toBe('Test Building');
    expect(body.indoorPlace.name).toBe('Room B12');
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: schoolAdminId,
      action: 'indoor_place.created',
      summary: 'Created indoor place Room B12',
    });
  });

  it('updates an indoor place in the School school only', async () => {
    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      const url = new URL(input);
      const method = init?.method ?? 'GET';

      if (url.pathname === '/rest/v1/indoor_places' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: indoorPlaceId,
            name: 'Room B12',
            photo_public_id: null,
          },
        ]));
      }

      if (url.pathname === '/rest/v1/buildings' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: buildingId,
            name: 'Test Building',
          },
        ]));
      }

      return Promise.resolve(Response.json([
        {
          ...indoorPlaceRow,
          name: 'Room B14',
        },
      ]));
    });
    const response = await updateIndoorPlace(
      jsonRequest(
        `https://mycatlas.vercel.app/api/admin/indoor-places/${indoorPlaceId}`,
        'PATCH',
        {
          ...validIndoorPlaceBody,
          name: 'Room B14',
        },
      ),
      routeContext(indoorPlaceId),
    );
    const body = (await response.json()) as {
      indoorPlace: {
        buildingName: string;
        name: string;
      };
    };
    const patchUrl = callUrl(2);

    expect(response.status).toBe(200);
    expect(callInit(2)?.method).toBe('PATCH');
    expect(patchUrl.searchParams.get('id')).toBe(`eq.${indoorPlaceId}`);
    expect(patchUrl.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(body.indoorPlace.name).toBe('Room B14');
    expect(body.indoorPlace.buildingName).toBe('Test Building');
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: schoolAdminId,
      action: 'indoor_place.updated',
      summary: 'Updated indoor place Room B14',
    });
  });

  it('returns 404 when updating an indoor place outside the School school', async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    const response = await updateIndoorPlace(
      jsonRequest(
        `https://mycatlas.vercel.app/api/admin/indoor-places/${indoorPlaceId}`,
        'PATCH',
        validIndoorPlaceBody,
      ),
      routeContext(indoorPlaceId),
    );

    expect(response.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('deletes an indoor place in the School school only', async () => {
    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      const url = new URL(input);
      const method = init?.method ?? 'GET';

      if (url.pathname === '/rest/v1/indoor_places' && method === 'GET') {
        return Promise.resolve(Response.json([
          {
            id: indoorPlaceId,
            name: 'Room B12',
            photo_public_id: null,
          },
        ]));
      }

      return Promise.resolve(Response.json([indoorPlaceRow]));
    });
    const response = await deleteIndoorPlace(
      new Request(
        `https://mycatlas.vercel.app/api/admin/indoor-places/${indoorPlaceId}`,
        {
          method: 'DELETE',
        },
      ),
      routeContext(indoorPlaceId),
    );
    const body = (await response.json()) as {
      deletedId: string;
    };
    const deleteUrl = callUrl(1);

    expect(response.status).toBe(200);
    expect(callInit(1)?.method).toBe('DELETE');
    expect(deleteUrl.searchParams.get('id')).toBe(`eq.${indoorPlaceId}`);
    expect(deleteUrl.searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(body.deletedId).toBe(indoorPlaceId);
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: schoolAdminId,
      action: 'indoor_place.deleted',
      summary: 'Deleted indoor place Room B12',
    });
  });

  it('rejects a malformed indoor place id', async () => {
    const response = await deleteIndoorPlace(
      new Request(
        'https://mycatlas.vercel.app/api/admin/indoor-places/nope',
        {
          method: 'DELETE',
        },
      ),
      routeContext('nope'),
    );

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('admin upload signing route', () => {
  function enableCloudinary() {
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'catlas-demo';
    process.env.CLOUDINARY_API_KEY = 'key-test';
    process.env.CLOUDINARY_API_SECRET = 'secret-test';
  }

  it('reports uploads as not configured when keys are missing', async () => {
    const response = await signUpload(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/uploads/sign',
      'POST',
      {
        kind: 'buildings',
      },
    ));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(503);
    expect(body.error.code).toBe('UPLOADS_NOT_CONFIGURED');
  });

  it('rejects roles other than the School', async () => {
    enableCloudinary();
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'faculty',
    }));
    const response = await signUpload(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/uploads/sign',
      'POST',
      {
        kind: 'buildings',
      },
    ));

    expect(response.status).toBe(403);
  });

  it('signs an upload inside the School school folder', async () => {
    enableCloudinary();
    const response = await signUpload(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/uploads/sign',
      'POST',
      {
        kind: 'locations',
      },
    ));
    const body = (await response.json()) as {
      cloudName: string;
      apiKey: string;
      timestamp: number;
      folder: string;
      signature: string;
    };

    expect(response.status).toBe(200);
    expect(body.cloudName).toBe('catlas-demo');
    expect(body.apiKey).toBe('key-test');
    expect(body.folder).toBe(`catlas/${schoolId}/locations`);
    expect(body.signature).toBe(signCloudinaryParams(
      {
        folder: body.folder,
        timestamp: body.timestamp,
      },
      'secret-test',
    ));
  });

  it('signs an indoor place upload inside the School school folder', async () => {
    enableCloudinary();
    const response = await signUpload(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/uploads/sign',
      'POST',
      {
        kind: 'indoor-places',
      },
    ));
    const body = (await response.json()) as {
      folder: string;
    };

    expect(response.status).toBe(200);
    expect(body.folder).toBe(`catlas/${schoolId}/indoor-places`);
  });

  it('signs event banners for content posters in the school folder', async () => {
    enableCloudinary();
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'faculty',
      facultyId: buildingId,
    }));
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        ends_on: '2099-12-31',
      },
    ]));
    const response = await signUpload(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/uploads/sign',
      'POST',
      {
        kind: 'event-banners',
      },
    ));
    const body = (await response.json()) as {
      folder: string;
    };

    expect(response.status).toBe(200);
    expect(body.folder).toBe(`catlas/${schoolId}/event-banners`);
    expect(callUrl(0).pathname).toBe('/rest/v1/academic_sessions');
  });

  it('blocks event banner uploads when the session has ended', async () => {
    enableCloudinary();
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'school',
    }));
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        ends_on: '2000-01-01',
      },
    ]));
    const response = await signUpload(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/uploads/sign',
      'POST',
      {
        kind: 'event-banners',
      },
    ));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(423);
    expect(body.error.code).toBe('SESSION_LOCKED');
  });

  it('rejects class governors from signing event banners', async () => {
    enableCloudinary();
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      departmentId: locationId,
      level: 300,
    }));
    const response = await signUpload(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/uploads/sign',
      'POST',
      {
        kind: 'event-banners',
      },
    ));

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects an unknown upload kind', async () => {
    enableCloudinary();
    const response = await signUpload(jsonRequest(
      'https://mycatlas.vercel.app/api/admin/uploads/sign',
      'POST',
      {
        kind: 'other',
      },
    ));

    expect(response.status).toBe(400);
  });
});
