// @vitest-environment node
import {
  beforeEach, describe, expect, it, vi,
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
  GET, POST,
} from '@/app/api/founder/accounts/route';

const fetchMock = vi.fn();

function founderSession() {
  return {
    user: {
      id: 'founder-1',
      email: 'founder@example.com',
      role: 'founder',
      schoolId: null,
      mustChangePassword: false,
      provider: 'supabase',
    },
    redirectTo: '/admin/founder',
  };
}

function createRequest(body: unknown) {
  return new Request('https://mycatlas.vercel.app/api/founder/accounts', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

const validBody = {
  firstName: 'Ada',
  surname: 'Obi',
  phone: '+2348000000000',
  email: 'ada.admin@example.com',
  role: 'class_governor',
  schoolId: '11111111-1111-4111-8111-111111111111',
  facultyId: '22222222-2222-4222-8222-222222222222',
  departmentId: '33333333-3333-4333-8333-333333333333',
  level: 300,
};

function defaultFetch(input: string | URL, init?: RequestInit) {
  const url = new URL(String(input));
  const method = init?.method ?? 'GET';

  if (url.pathname === '/rest/v1/schools') {
    return Promise.resolve(Response.json([
      {
        id: '11111111-1111-4111-8111-111111111111',
      },
    ]));
  }

  if (url.pathname === '/rest/v1/faculties') {
    return Promise.resolve(Response.json([
      {
        id: '22222222-2222-4222-8222-222222222222',
      },
    ]));
  }

  if (url.pathname === '/rest/v1/departments') {
    return Promise.resolve(Response.json([
      {
        id: '33333333-3333-4333-8333-333333333333',
      },
    ]));
  }

  if (url.pathname === '/auth/v1/admin/users' && method === 'POST') {
    return Promise.resolve(Response.json({
      id: 'new-user-1',
    }));
  }

  if (url.pathname === '/rest/v1/profiles' && method === 'POST') {
    return Promise.resolve(new Response(null, {
      status: 201,
    }));
  }

  if (url.pathname.startsWith('/auth/v1/admin/users/') && method === 'DELETE') {
    return Promise.resolve(new Response(null, {
      status: 200,
    }));
  }

  return Promise.resolve(new Response(null, {
    status: 404,
  }));
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(founderSession());
  mocks.writeAuditEntry.mockReset();
  mocks.writeAuditEntry.mockResolvedValue(true);
  fetchMock.mockReset();
  fetchMock.mockImplementation(defaultFetch);
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('founder accounts route', () => {
  it('rejects listing for a non-founder', async () => {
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

  it('lists dashboard accounts without students', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        id: 'account-1',
        role: 'dean',
        first_name: 'Ada',
        surname: 'Obi',
        phone: '+2348000000000',
        level: null,
        school_id: '11111111-1111-4111-8111-111111111111',
        faculty_id: '22222222-2222-4222-8222-222222222222',
        department_id: null,
        must_change_password: false,
        created_at: '2026-01-01T00:00:00.000Z',
        schools: {
          name: 'Demo University',
        },
        faculties: {
          name: 'Engineering',
        },
        departments: null,
      },
    ]));
    const response = await GET();
    const body = (await response.json()) as {
      accounts: Array<{
        name: string;
        role: string;
        faculty: string;
      }>;
    };
    const [url] = fetchMock.mock.calls[0] as [string];

    expect(response.status).toBe(200);
    expect(body.accounts).toEqual([
      {
        id: 'account-1',
        role: 'dean',
        firstName: 'Ada',
        surname: 'Obi',
        name: 'Ada Obi',
        phone: '+2348000000000',
        level: null,
        schoolId: '11111111-1111-4111-8111-111111111111',
        school: 'Demo University',
        facultyId: '22222222-2222-4222-8222-222222222222',
        faculty: 'Engineering',
        departmentId: null,
        department: '',
        mustChangePassword: false,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    expect(new URL(url).searchParams.get('role')).toBe('neq.student');
  });

  it('rejects a role with invalid scope details', async () => {
    const response = await POST(createRequest({
      ...validBody,
      role: 'school',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a department account without a department', async () => {
    const response = await POST(createRequest({
      ...validBody,
      role: 'hod',
      departmentId: null,
      level: null,
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a department that is not inside the chosen school', async () => {
    fetchMock.mockImplementation((input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input));

      if (url.pathname === '/rest/v1/schools') {
        return Promise.resolve(Response.json([
          {
            id: '11111111-1111-4111-8111-111111111111',
          },
        ]));
      }

      if (url.pathname === '/rest/v1/faculties') {
        return Promise.resolve(Response.json([
          {
            id: '22222222-2222-4222-8222-222222222222',
          },
        ]));
      }

      if (url.pathname === '/rest/v1/departments') {
        return Promise.resolve(Response.json([]));
      }

      return defaultFetch(input, init);
    });
    const response = await POST(createRequest(validBody));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_SCOPE');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('creates the account with a one-time temporary password', async () => {
    const response = await POST(createRequest(validBody));
    const body = (await response.json()) as {
      temporaryPassword: string;
      account: {
        id: string;
        role: string;
        mustChangePassword: boolean;
      };
    };

    expect(response.status).toBe(201);
    expect(body.account.id).toBe('new-user-1');
    expect(body.account.role).toBe('class_governor');
    expect(body.account.mustChangePassword).toBe(true);
    expect(body.temporaryPassword.length).toBeGreaterThanOrEqual(16);

    const createCall = fetchMock.mock.calls.find(([input]) => {
      return new URL(String(input)).pathname === '/auth/v1/admin/users';
    });
    const createOptions = createCall?.[1] as {
      body: string;
      headers: Record<string, string>;
    };
    const createBody = JSON.parse(createOptions.body) as {
      email: string;
      password: string;
      email_confirm: boolean;
      user_metadata: {
        account_type: string;
      };
    };

    expect(createBody.email).toBe('ada.admin@example.com');
    expect(createBody.password).toBe(body.temporaryPassword);
    expect(createBody.email_confirm).toBe(true);
    expect(createBody.user_metadata.account_type).toBe('admin');
    expect(createOptions.headers.Authorization).toBe('Bearer sb_secret_test');

    const profileCall = fetchMock.mock.calls.find(([input]) => {
      return new URL(String(input)).pathname === '/rest/v1/profiles';
    });
    const profileOptions = profileCall?.[1] as {
      body: string;
    };
    const profileBody = JSON.parse(profileOptions.body) as Record<
      string,
      unknown
    >;

    expect(profileBody).toEqual({
      id: 'new-user-1',
      school_id: '11111111-1111-4111-8111-111111111111',
      faculty_id: '22222222-2222-4222-8222-222222222222',
      department_id: '33333333-3333-4333-8333-333333333333',
      role: 'class_governor',
      surname: 'Obi',
      first_name: 'Ada',
      phone: '+2348000000000',
      level: 300,
      must_change_password: true,
    });
    expect(profileBody).not.toHaveProperty('password');

    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId: '11111111-1111-4111-8111-111111111111',
      actorRole: 'founder',
      actorId: 'founder-1',
      action: 'account.created',
      summary: 'Created dashboard account with role class_governor',
    });
  });

  it('reports an existing email as a conflict', async () => {
    fetchMock.mockImplementation((input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input));

      if (
        url.pathname === '/auth/v1/admin/users'
        && init?.method === 'POST'
      ) {
        return Promise.resolve(new Response('{}', {
          status: 422,
        }));
      }

      return defaultFetch(input, init);
    });
    const response = await POST(createRequest(validBody));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(409);
    expect(body.error.code).toBe('EMAIL_EXISTS');
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('rolls back the auth user when the profile insert fails', async () => {
    fetchMock.mockImplementation((input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input));

      if (
        url.pathname === '/rest/v1/profiles'
        && init?.method === 'POST'
      ) {
        return Promise.resolve(new Response('{}', {
          status: 500,
        }));
      }

      return defaultFetch(input, init);
    });
    const response = await POST(createRequest(validBody));

    expect(response.status).toBe(502);

    const deleteCall = fetchMock.mock.calls.find(([input, init]) => {
      const url = new URL(String(input));

      return (
        url.pathname === '/auth/v1/admin/users/new-user-1'
        && init?.method === 'DELETE'
      );
    });

    expect(deleteCall).toBeTruthy();
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });
});
