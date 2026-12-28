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
} from '@/app/api/admin/accounts/route';

const fetchMock = vi.fn();
const schoolId = '11111111-1111-4111-8111-111111111111';
const otherSchoolId = '99999999-9999-4999-8999-999999999999';
const facultyId = '22222222-2222-4222-8222-222222222222';
const departmentId = '33333333-3333-4333-8333-333333333333';

function sessionFor(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: 'parent-1',
      email: 'parent@example.com',
      name: 'Parent User',
      firstName: 'Parent',
      surname: 'User',
      phone: '',
      avatarUrl: '',
      school: 'Test School',
      schoolId: null,
      faculty: '',
      facultyId: null,
      department: '',
      departmentId: null,
      level: null,
      role: 'founder',
      provider: 'supabase',
      mustChangePassword: false,
      enrollmentStatus: null,
      ...overrides,
    },
    redirectTo: '/admin/founder',
  };
}

function createRequest(body: unknown) {
  return new Request('https://mycatlas.vercel.app/api/admin/accounts', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

const schoolAccountBody = {
  firstName: 'Ada',
  surname: 'Obi',
  phone: '+2348000000000',
  email: 'ada.school@example.com',
  role: 'school',
  schoolId,
  facultyId: null,
  departmentId: null,
  level: null,
};

function defaultFetch(input: string | URL, init?: RequestInit) {
  const url = new URL(String(input));
  const method = init?.method ?? 'GET';

  if (url.pathname === '/rest/v1/schools') {
    return Promise.resolve(Response.json([
      {
        id: schoolId,
      },
    ]));
  }

  if (url.pathname === '/rest/v1/faculties') {
    return Promise.resolve(Response.json([
      {
        id: facultyId,
      },
    ]));
  }

  if (url.pathname === '/rest/v1/departments') {
    return Promise.resolve(Response.json([
      {
        id: departmentId,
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

  if (
    url.pathname.startsWith('/auth/v1/admin/users/')
    && method === 'DELETE'
  ) {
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
  mocks.getSession.mockResolvedValue(sessionFor());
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

describe('admin accounts route', () => {
  it('rejects accounts whose role cannot manage dashboard accounts', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      id: 'student-1',
      role: 'student',
      schoolId,
    }));
    const response = await GET();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lists only School accounts for the founder', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        id: 'account-1',
        role: 'school',
        first_name: 'Ada',
        surname: 'Obi',
        phone: '+2348000000000',
        level: null,
        school_id: schoolId,
        faculty_id: null,
        department_id: null,
        must_change_password: false,
        created_at: '2026-01-01T00:00:00.000Z',
        schools: {
          name: 'Demo University',
        },
        faculties: null,
        departments: null,
      },
    ]));
    const response = await GET();
    const body = (await response.json()) as {
      accounts: Array<{
        name: string;
        role: string;
        school: string;
        faculty: string;
        department: string;
      }>;
    };
    const [url] = fetchMock.mock.calls[0] as [string];

    expect(response.status).toBe(200);
    expect(body.accounts).toEqual([
      {
        id: 'account-1',
        role: 'school',
        firstName: 'Ada',
        surname: 'Obi',
        name: 'Ada Obi',
        phone: '+2348000000000',
        level: null,
        schoolId,
        school: 'Demo University',
        facultyId: null,
        faculty: '',
        departmentId: null,
        department: '',
        mustChangePassword: false,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    expect(new URL(url).searchParams.get('role')).toBe('eq.school');
    expect(new URL(url).searchParams.has('school_id')).toBe(false);
  });

  it('lists Faculty accounts scoped to the School school', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      id: 'school-admin-1',
      role: 'school',
      schoolId,
    }));
    fetchMock.mockResolvedValueOnce(Response.json([]));
    const response = await GET();
    const [url] = fetchMock.mock.calls[0] as [string];
    const params = new URL(url).searchParams;

    expect(response.status).toBe(200);
    expect(params.get('role')).toBe('eq.faculty');
    expect(params.get('school_id')).toBe(`eq.${schoolId}`);
    expect(params.has('faculty_id')).toBe(false);
  });

  it('rejects a dashboard account role the parent cannot create', async () => {
    const response = await POST(createRequest({
      ...schoolAccountBody,
      role: 'faculty',
      facultyId,
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN_ROLE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects extra scope details for a School account', async () => {
    const response = await POST(createRequest({
      ...schoolAccountBody,
      facultyId,
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_SCOPE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a School trying to create accounts in another school', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      id: 'school-admin-1',
      role: 'school',
      schoolId,
    }));
    const response = await POST(createRequest({
      ...schoolAccountBody,
      role: 'faculty',
      email: 'ada.faculty@example.com',
      schoolId: otherSchoolId,
      facultyId,
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN_SCOPE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a Faculty account in an unavailable faculty', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      id: 'school-admin-1',
      role: 'school',
      schoolId,
    }));
    fetchMock.mockImplementation((input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input));

      if (url.pathname === '/rest/v1/faculties') {
        return Promise.resolve(Response.json([]));
      }

      return defaultFetch(input, init);
    });
    const response = await POST(createRequest({
      ...schoolAccountBody,
      role: 'faculty',
      email: 'ada.faculty@example.com',
      facultyId,
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_SCOPE');
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('creates a School account with a one-time temporary password', async () => {
    const response = await POST(createRequest(schoolAccountBody));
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
    expect(body.account.role).toBe('school');
    expect(body.account.mustChangePassword).toBe(true);
    expect(body.temporaryPassword).toHaveLength(8);
    expect(body.temporaryPassword).toMatch(/[A-Z]/);
    expect(body.temporaryPassword).toMatch(/[0-9]/);
    expect(body.temporaryPassword).toMatch(/[#$%&*!]/);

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

    expect(createBody.email).toBe('ada.school@example.com');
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
      school_id: schoolId,
      faculty_id: null,
      department_id: null,
      role: 'school',
      surname: 'Obi',
      first_name: 'Ada',
      phone: '+2348000000000',
      level: null,
      must_change_password: true,
      enrollment_status: 'accepted',
    });
    expect(profileBody).not.toHaveProperty('password');

    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'founder',
      actorId: 'parent-1',
      action: 'account.created',
      summary: 'Created dashboard account with role school',
    });
  });

  it('lets an HOD create a class governor at a level', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      id: 'hod-1',
      role: 'hod',
      schoolId,
      facultyId,
      departmentId,
    }));
    const response = await POST(createRequest({
      ...schoolAccountBody,
      role: 'class_governor',
      email: 'governor@example.com',
      schoolId: null,
      facultyId: null,
      departmentId: null,
      level: 300,
    }));

    expect(response.status).toBe(201);

    const profileCall = fetchMock.mock.calls.find(([input]) => {
      return new URL(String(input)).pathname === '/rest/v1/profiles';
    });
    const profileBody = JSON.parse(
      (profileCall?.[1] as {
        body: string
      }).body,
    ) as Record<string, unknown>;

    expect(profileBody).toMatchObject({
      school_id: schoolId,
      faculty_id: facultyId,
      department_id: departmentId,
      role: 'class_governor',
      level: 300,
      enrollment_status: 'accepted',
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
    const response = await POST(createRequest(schoolAccountBody));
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
    const response = await POST(createRequest(schoolAccountBody));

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
