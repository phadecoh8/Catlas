// @vitest-environment node
import {
  beforeEach, describe, expect, it, vi,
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
  GET,
} from '@/app/api/founder/counts/route';

const fetchMock = vi.fn();

const schoolOne = '11111111-1111-4111-8111-111111111111';
const schoolTwo = '22222222-2222-4222-8222-222222222222';

function founderSession() {
  return {
    user: {
      id: 'founder-1',
      email: 'founder@example.com',
      role: 'founder',
      schoolId: null,
      facultyId: null,
      departmentId: null,
      level: null,
      mustChangePassword: false,
      provider: 'supabase',
    },
    redirectTo: '/admin/founder',
  };
}

function defaultFetch(input: string | URL) {
  const url = new URL(String(input));

  if (url.pathname === '/rest/v1/schools') {
    return Promise.resolve(Response.json([
      {
        id: schoolOne,
        name: 'Demo University',
        is_active: true,
      },
      {
        id: schoolTwo,
        name: 'Second University',
        is_active: false,
      },
    ]));
  }

  if (url.pathname === '/rest/v1/profiles') {
    const schoolId = url.searchParams.get('school_id');
    const role = url.searchParams.get('role');
    let count = 0;

    if (schoolId === `eq.${schoolOne}`) {
      count = role === 'eq.student' ? 2 : 3;
    }

    if (schoolId === `eq.${schoolTwo}`) {
      count = role === 'eq.student' ? 4 : 6;
    }

    return Promise.resolve(new Response(null, {
      status: 200,
      headers: {
        'content-range': `0-0/${count}`,
      },
    }));
  }

  return Promise.resolve(new Response(null, {
    status: 404,
  }));
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(founderSession());
  fetchMock.mockReset();
  fetchMock.mockImplementation(defaultFetch);
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('founder counts route', () => {
  it('requires a founder session', async () => {
    mocks.getSession.mockResolvedValue({
      user: {
        id: 'school-1',
        role: 'school',
        mustChangePassword: false,
        provider: 'supabase',
      },
      redirectTo: '/admin/school',
    });
    const response = await GET();

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks the founder until a temporary password is changed', async () => {
    mocks.getSession.mockResolvedValue({
      ...founderSession(),
      user: {
        ...founderSession().user,
        mustChangePassword: true,
      },
    });
    const response = await GET();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns school-level counts only', async () => {
    const response = await GET();
    const body = (await response.json()) as {
      totals: {
        schools: number;
        registeredUsers: number;
        students: number;
        dashboardAccounts: number;
      };
      schools: Array<{
        id: string;
        name: string;
        isActive: boolean;
        registeredUsers: number;
        students: number;
        dashboardAccounts: number;
      }>;
    };

    expect(response.status).toBe(200);
    expect(body.totals).toEqual({
      schools: 2,
      registeredUsers: 9,
      students: 6,
      dashboardAccounts: 3,
    });
    expect(body.schools).toEqual([
      {
        id: schoolOne,
        name: 'Demo University',
        isActive: true,
        registeredUsers: 3,
        students: 2,
        dashboardAccounts: 1,
      },
      {
        id: schoolTwo,
        name: 'Second University',
        isActive: false,
        registeredUsers: 6,
        students: 4,
        dashboardAccounts: 2,
      },
    ]);
    expect(body.schools[0]).not.toHaveProperty('firstName');
    expect(body.schools[0]).not.toHaveProperty('email');
  });

  it('reports a failed counts query', async () => {
    fetchMock.mockImplementation((input: string | URL) => {
      const url = new URL(String(input));

      if (url.pathname === '/rest/v1/schools') {
        return Promise.resolve(Response.json([
          {
            id: schoolOne,
            name: 'Demo University',
            is_active: true,
          },
        ]));
      }

      return Promise.resolve(new Response(null, {
        status: 500,
      }));
    });
    const response = await GET();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(502);
    expect(body.error.code).toBe('COUNTS_QUERY_FAILED');
  });

  it('returns a service error when the schools query fails', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, {
      status: 500,
    }));
    const response = await GET();

    expect(response.status).toBe(502);
  });
});
