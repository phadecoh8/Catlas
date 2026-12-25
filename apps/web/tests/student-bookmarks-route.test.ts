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
  DELETE as deleteBookmark,
  GET as getBookmark,
  PUT as saveBookmark,
} from '@/app/api/student/bookmarks/[locationId]/route';

type FetchCall = [
  string,
  RequestInit | undefined,
];

const fetchMock = vi.fn();

const schoolId = '11111111-1111-4111-8111-111111111111';
const otherSchoolId = '99999999-9999-4999-8999-999999999999';
const placeId = '22222222-2222-4222-8222-222222222222';
const studentId = 'student-1';

function sessionFor(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: studentId,
      email: 'student@example.com',
      role: 'student',
      schoolId,
      mustChangePassword: false,
      provider: 'supabase',
      enrollmentStatus: 'accepted',
      ...overrides,
    },
    redirectTo: '/home',
  };
}

function routeContext(id = placeId) {
  return {
    params: Promise.resolve({
      locationId: id,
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
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('student bookmark routes', () => {
  it('rejects non-student users and invalid place ids', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'faculty',
    }));
    const forbidden = await getBookmark(
      new Request('https://mycatlas.vercel.app/api/bookmarks'),
      routeContext(),
    );

    expect(forbidden.status).toBe(403);

    mocks.getSession.mockResolvedValue(sessionFor());
    const invalid = await getBookmark(
      new Request('https://mycatlas.vercel.app/api/bookmarks'),
      routeContext('not-a-uuid'),
    );

    expect(invalid.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('checks the saved state scoped to the session user and school', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        location_id: placeId,
      },
    ]));
    const response = await getBookmark(
      new Request('https://mycatlas.vercel.app/api/bookmarks'),
      routeContext(),
    );
    const query = callUrl(0).searchParams;

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      saved: true,
    });
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('user_id')).toBe(`eq.${studentId}`);
    expect(query.get('location_id')).toBe(`eq.${placeId}`);
  });

  it('saves a building bookmark with server-side user and school ids', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([
        {
          id: placeId,
        },
      ]))
      .mockResolvedValueOnce(Response.json(null, {
        status: 201,
      }));
    const response = await saveBookmark(
      new Request('https://mycatlas.vercel.app/api/bookmarks', {
        method: 'PUT',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          schoolId: otherSchoolId,
          userId: 'other-user',
        }),
      }),
      routeContext(),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      saved: true,
    });
    expect(callUrl(0).pathname).toBe('/rest/v1/buildings');
    expect(callUrl(0).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(1).searchParams.get('on_conflict'))
      .toBe('user_id,location_id');
    expect(callBody(1)).toEqual({
      user_id: studentId,
      location_id: placeId,
      school_id: schoolId,
    });
  });

  it('saves a location bookmark when only the locations table has it', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([
        {
          id: placeId,
        },
      ]))
      .mockResolvedValueOnce(Response.json(null, {
        status: 201,
      }));
    const response = await saveBookmark(
      new Request('https://mycatlas.vercel.app/api/bookmarks', {
        method: 'PUT',
      }),
      routeContext(),
    );

    expect(response.status).toBe(201);
    expect(callUrl(0).pathname).toBe('/rest/v1/buildings');
    expect(callUrl(1).pathname).toBe('/rest/v1/locations');
    expect(callUrl(1).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(2).pathname).toBe('/rest/v1/bookmarks');
  });

  it('does not save a place that is not in the student school', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([]));
    const response = await saveBookmark(
      new Request('https://mycatlas.vercel.app/api/bookmarks', {
        method: 'PUT',
      }),
      routeContext(),
    );
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(404);
    expect(body.error.code).toBe('PLACE_NOT_FOUND');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(callUrl(0).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(1).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
  });

  it('removes a bookmark scoped to the session user and school', async () => {
    fetchMock.mockResolvedValueOnce(Response.json(null));
    const response = await deleteBookmark(
      new Request('https://mycatlas.vercel.app/api/bookmarks', {
        method: 'DELETE',
      }),
      routeContext(),
    );
    const query = callUrl(0).searchParams;

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      saved: false,
    });
    expect(callInit(0)?.method).toBe('DELETE');
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('user_id')).toBe(`eq.${studentId}`);
    expect(query.get('location_id')).toBe(`eq.${placeId}`);
  });

  it('reports bookmark storage failures', async () => {
    fetchMock.mockResolvedValueOnce(new Response('fail', {
      status: 500,
    }));
    const response = await getBookmark(
      new Request('https://mycatlas.vercel.app/api/bookmarks'),
      routeContext(),
    );

    expect(response.status).toBe(502);
  });
});
