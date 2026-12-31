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
  GET as getStudentFaculties,
} from '@/app/api/student/faculties/route';

type FetchCall = [
  string,
  RequestInit | undefined,
];

const fetchMock = vi.fn();
const schoolId = '11111111-1111-4111-8111-111111111111';

const facultyRows = [
  {
    id: 'faculty-engineering',
    name: 'Faculty of Engineering',
  },
  {
    id: 'faculty-science',
    name: 'Faculty of Science',
  },
];

const departmentRows = [
  {
    id: 'department-mechanical',
    name: 'Mechanical Engineering',
    faculty_id: 'faculty-engineering',
  },
  {
    id: 'department-physics',
    name: 'Physics',
    faculty_id: 'faculty-science',
  },
  {
    id: 'department-orphan',
    name: 'Orphan Department',
    faculty_id: 'faculty-other-school',
  },
];

function sessionFor(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: 'student-1',
      email: 'student@example.com',
      role: 'student',
      schoolId,
      facultyId: 'faculty-engineering',
      departmentId: 'department-mechanical',
      level: 300,
      mustChangePassword: false,
      provider: 'supabase',
      enrollmentStatus: 'accepted',
      ...overrides,
    },
    redirectTo: '/home',
  };
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(sessionFor());
  fetchMock.mockReset();
  fetchMock.mockImplementation((input: string) => {
    const url = new URL(input);

    if (url.pathname.endsWith('/rest/v1/faculties')) {
      return Promise.resolve(Response.json(facultyRows));
    }

    if (url.pathname.endsWith('/rest/v1/departments')) {
      return Promise.resolve(Response.json(departmentRows));
    }

    return Promise.resolve(new Response('not found', {
      status: 404,
    }));
  });
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('student faculties route', () => {
  it('requires a signed-in student session', async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await getStudentFaculties();

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects roles other than student', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'school',
    }));
    const response = await getStudentFaculties();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN_ROLE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a student without a school scope', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      schoolId: null,
    }));
    const response = await getStudentFaculties();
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

    const response = await getStudentFaculties();

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns only the signed-in student school faculties', async () => {
    const response = await getStudentFaculties();
    const body = (await response.json()) as {
      faculties: Array<{
        id: string;
        name: string;
      }>;
      departments: Array<{
        id: string;
        name: string;
        facultyId: string;
      }>;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(body.faculties).toEqual(facultyRows);
    expect(body.departments).toEqual([
      {
        id: 'department-mechanical',
        name: 'Mechanical Engineering',
        facultyId: 'faculty-engineering',
      },
      {
        id: 'department-physics',
        name: 'Physics',
        facultyId: 'faculty-science',
      },
    ]);

    const facultyCall = fetchMock.mock.calls[0] as FetchCall;
    const departmentCall = fetchMock.mock.calls[1] as FetchCall;
    const facultyUrl = new URL(facultyCall[0]);
    const departmentUrl = new URL(departmentCall[0]);

    expect(facultyUrl.searchParams.get('school_id')).toBe(
      `eq.${schoolId}`,
    );
    expect(facultyUrl.searchParams.get('is_active')).toBe('eq.true');
    expect(departmentUrl.searchParams.get('school_id')).toBe(
      `eq.${schoolId}`,
    );
    expect(departmentUrl.searchParams.get('is_active')).toBe('eq.true');
  });

  it('reports query failures without exposing database details', async () => {
    fetchMock.mockImplementation(() => {
      return Promise.resolve(new Response('not found', {
        status: 404,
      }));
    });

    const response = await getStudentFaculties();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(502);
    expect(body.error.code).toBe('FACULTIES_QUERY_FAILED');
  });
});
