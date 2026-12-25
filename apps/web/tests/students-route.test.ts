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
  GET,
} from '@/app/api/admin/students/route';

const fetchMock = vi.fn();

function sessionFor(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: 'viewer-1',
      email: 'viewer@example.com',
      role: 'school',
      schoolId: '11111111-1111-4111-8111-111111111111',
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

function listRequest(query = '') {
  return new Request(
    `https://mycatlas.vercel.app/api/admin/students${query}`,
  );
}

function studentResponse() {
  return Response.json(
    [
      {
        id: 'student-1',
        first_name: 'Ada',
        surname: 'Obi',
        matric_no: 'CAT/001',
        phone: '+2348000000000',
        level: 300,
        department_id: '33333333-3333-4333-8333-333333333333',
        faculty_id: '22222222-2222-4222-8222-222222222222',
        departments: {
          name: 'Mechatronics',
        },
        faculties: {
          name: 'Engineering',
        },
      },
    ],
    {
      headers: {
        'content-range': '0-0/1',
      },
    },
  );
}

function queryOf(callIndex = 0) {
  const [url] = fetchMock.mock.calls[callIndex] as [string];

  return new URL(url).searchParams;
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(sessionFor());
  mocks.writeAuditEntry.mockReset();
  mocks.writeAuditEntry.mockResolvedValue(true);
  fetchMock.mockReset();
  fetchMock.mockImplementation(() => {
    return Promise.resolve(studentResponse());
  });
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('admin students route', () => {
  it('requires a signed-in admin', async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await GET(listRequest());

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks the founder from individual student lists', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'founder',
      schoolId: null,
    }));
    const response = await GET(listRequest());
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FOUNDER_COUNTS_ONLY');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('limits a class governor to their department and level', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      facultyId: '22222222-2222-4222-8222-222222222222',
      departmentId: '33333333-3333-4333-8333-333333333333',
      level: 300,
    }));
    const response = await GET(listRequest());
    const params = queryOf();

    expect(response.status).toBe(200);
    expect(params.get('school_id')).toBe('eq.11111111-1111-4111-8111-111111111111');
    expect(params.get('role')).toBe('eq.student');
    expect(params.get('faculty_id')).toBe('eq.22222222-2222-4222-8222-222222222222');
    expect(params.get('department_id')).toBe('eq.33333333-3333-4333-8333-333333333333');
    expect(params.get('level')).toBe('eq.300');
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId: '11111111-1111-4111-8111-111111111111',
      actorRole: 'class_governor',
      actorId: 'viewer-1',
      action: 'students.list_viewed',
      summary: 'Viewed student list (role=class_governor, level=300)',
    });
  });

  it('rejects a class governor asking for another level', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      facultyId: '22222222-2222-4222-8222-222222222222',
      departmentId: '33333333-3333-4333-8333-333333333333',
      level: 300,
    }));
    const response = await GET(listRequest('?level=400'));

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows a department account to filter its own levels', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'hod',
      facultyId: '22222222-2222-4222-8222-222222222222',
      departmentId: '33333333-3333-4333-8333-333333333333',
      level: null,
    }));
    const response = await GET(listRequest('?level=200'));
    const params = queryOf();

    expect(response.status).toBe(200);
    expect(params.get('faculty_id')).toBe('eq.22222222-2222-4222-8222-222222222222');
    expect(params.get('department_id')).toBe('eq.33333333-3333-4333-8333-333333333333');
    expect(params.get('level')).toBe('eq.200');
  });

  it('rejects a department account asking for another department', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'hod',
      facultyId: '22222222-2222-4222-8222-222222222222',
      departmentId: '33333333-3333-4333-8333-333333333333',
      level: null,
    }));
    const response = await GET(listRequest('?departmentId=44444444-4444-4444-8444-444444444444'));

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('limits a faculty account to their faculty across departments', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'faculty',
      facultyId: '22222222-2222-4222-8222-222222222222',
      departmentId: null,
      level: null,
    }));
    const response = await GET(listRequest('?departmentId=44444444-4444-4444-8444-444444444444'));
    const params = queryOf();

    expect(response.status).toBe(200);
    expect(params.get('school_id')).toBe('eq.11111111-1111-4111-8111-111111111111');
    expect(params.get('faculty_id')).toBe('eq.22222222-2222-4222-8222-222222222222');
    expect(params.get('department_id')).toBe('eq.44444444-4444-4444-8444-444444444444');
  });

  it('limits the School role to their school', async () => {
    const response = await GET(listRequest());
    const params = queryOf();

    expect(response.status).toBe(200);
    expect(params.get('school_id')).toBe('eq.11111111-1111-4111-8111-111111111111');
    expect(params.get('role')).toBe('eq.student');
    expect(params.has('faculty_id')).toBe(false);
    expect(params.has('department_id')).toBe(false);
    expect(params.has('level')).toBe(false);
  });

  it('returns paginated student details', async () => {
    const response = await GET(listRequest('?limit=1'));
    const body = (await response.json()) as {
      items: Array<{
        name: string;
        matricNo: string;
        department: string;
        faculty: string;
      }>;
      total: number;
      nextCursor: string | null;
    };

    expect(response.status).toBe(200);
    expect(body.total).toBe(1);
    expect(body.nextCursor).toBeNull();
    expect(body.items[0]).toEqual({
      id: 'student-1',
      firstName: 'Ada',
      surname: 'Obi',
      name: 'Ada Obi',
      matricNo: 'CAT/001',
      phone: '+2348000000000',
      level: 300,
      departmentId: '33333333-3333-4333-8333-333333333333',
      department: 'Mechatronics',
      facultyId: '22222222-2222-4222-8222-222222222222',
      faculty: 'Engineering',
    });
  });

  it('rejects an invalid cursor', async () => {
    const response = await GET(listRequest('?cursor=not-a-cursor'));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks the list when the audit write fails', async () => {
    mocks.writeAuditEntry.mockResolvedValue(false);
    const response = await GET(listRequest());
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(503);
    expect(body.error.code).toBe('AUDIT_UNAVAILABLE');
  });
});
