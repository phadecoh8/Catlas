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
  GET as getAdminFeedback,
} from '@/app/api/admin/feedback/route';
import {
  GET as getFounderFeedback,
} from '@/app/api/founder/feedback/route';
import {
  PATCH as updateFeedbackLevel,
} from '@/app/api/founder/feedback/[id]/route';
import {
  POST as submitFeedback,
} from '@/app/api/student/feedback/route';

type FetchCall = [
  string,
  RequestInit | undefined,
];

const fetchMock = vi.fn();

const schoolId = '11111111-1111-4111-8111-111111111111';
const otherSchoolId = '99999999-9999-4999-8999-999999999999';
const facultyId = '22222222-2222-4222-8222-222222222222';
const departmentId = '44444444-4444-4444-8444-444444444444';
const studentId = '55555555-5555-4555-8555-555555555555';
const feedbackId = '66666666-6666-4666-8666-666666666666';
const founderId = 'founder-1';

function studentSession(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: studentId,
      email: 'student@example.com',
      name: 'Ada Okafor',
      firstName: 'Ada',
      surname: 'Okafor',
      phone: '',
      avatarUrl: '',
      school: 'Demo University',
      schoolId,
      faculty: 'Engineering',
      facultyId,
      department: 'Mechanical Engineering',
      departmentId,
      level: 300,
      role: 'student',
      provider: 'supabase',
      mustChangePassword: false,
      enrollmentStatus: 'accepted',
      ...overrides,
    },
    redirectTo: '/home',
  };
}

function staffSession(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: 'staff-1',
      email: 'staff@example.com',
      name: 'Staff User',
      firstName: 'Staff',
      surname: 'User',
      phone: '',
      avatarUrl: '',
      school: 'Demo University',
      schoolId,
      faculty: 'Engineering',
      facultyId,
      department: 'Mechanical Engineering',
      departmentId,
      level: null,
      role: 'hod',
      provider: 'supabase',
      mustChangePassword: false,
      ...overrides,
    },
    redirectTo: '/admin/department',
  };
}

function founderSession(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: founderId,
      email: 'founder@example.com',
      name: 'Founder',
      firstName: 'Founder',
      surname: 'User',
      phone: '',
      avatarUrl: '',
      school: '',
      schoolId: null,
      faculty: '',
      facultyId: null,
      department: '',
      departmentId: null,
      level: null,
      role: 'founder',
      provider: 'supabase',
      mustChangePassword: false,
      ...overrides,
    },
    redirectTo: '/admin/founder',
  };
}

function feedbackRow(overrides: Record<string, unknown> = {
}) {
  return {
    id: feedbackId,
    school_id: schoolId,
    faculty_id: facultyId,
    department_id: departmentId,
    user_id: studentId,
    message: 'My level is wrong.',
    status: 'open',
    created_at: '2026-12-23T09:00:00Z',
    updated_at: '2026-12-23T09:00:00Z',
    profiles: {
      first_name: 'Ada',
      surname: 'Okafor',
      level: 300,
    },
    schools: {
      name: 'Demo University',
    },
    faculties: {
      name: 'Engineering',
    },
    departments: {
      name: 'Mechanical Engineering',
    },
    ...overrides,
  };
}

function jsonRequest(
  url: string,
  body: unknown,
  method = 'POST',
) {
  return new Request(
    `https://mycatlas.vercel.app${url}`,
    {
      method,
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  );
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
  return JSON.parse(String(callInit(index)?.body)) as Record<string, unknown>;
}

function contextForFeedback(id = feedbackId) {
  return {
    params: Promise.resolve({
      id,
    }),
  };
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(studentSession());
  mocks.writeAuditEntry.mockReset();
  mocks.writeAuditEntry.mockResolvedValue(true);
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('student feedback submission', () => {
  it('stores feedback with the signed-in student scope only', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        id: feedbackId,
        message: 'The lab timetable is confusing.',
        status: 'open',
        created_at: '2026-12-23T09:00:00Z',
      },
    ], {
      status: 201,
    }));
    const response = await submitFeedback(jsonRequest(
      '/api/student/feedback',
      {
        message: '  The lab timetable is confusing.  ',
        schoolId: otherSchoolId,
        facultyId: '33333333-3333-4333-8333-333333333333',
        departmentId: '77777777-7777-4777-8777-777777777777',
        userId: 'other-user',
      },
    ));
    const body = (await response.json()) as {
      feedback: {
        id: string;
        message: string;
        status: string;
      };
    };

    expect(response.status).toBe(201);
    expect(body.feedback.id).toBe(feedbackId);
    expect(body.feedback.message).toBe('The lab timetable is confusing.');
    expect(callUrl(0).pathname).toBe('/rest/v1/feedback');
    expect(callInit(0)?.method).toBe('POST');
    expect(callBody(0)).toEqual({
      school_id: schoolId,
      faculty_id: facultyId,
      department_id: departmentId,
      user_id: studentId,
      message: 'The lab timetable is confusing.',
    });
  });

  it('rejects a student without a department scope', async () => {
    mocks.getSession.mockResolvedValue(studentSession({
      departmentId: null,
    }));
    const response = await submitFeedback(jsonRequest(
      '/api/student/feedback',
      {
        message: 'Hello',
      },
    ));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN_SCOPE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects empty feedback before writing', async () => {
    const response = await submitFeedback(jsonRequest(
      '/api/student/feedback',
      {
        message: '   ',
      },
    ));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('dashboard feedback lists', () => {
  it('scopes HOD feedback to the department and faculty', async () => {
    mocks.getSession.mockResolvedValue(staffSession());
    fetchMock.mockResolvedValueOnce(Response.json([
      feedbackRow(),
    ]));
    const response = await getAdminFeedback();
    const body = (await response.json()) as {
      feedback: Array<{
        id: string;
        studentName: string;
        studentLevel: number | null;
        departmentName: string;
      }>;
    };
    const query = callUrl(0).searchParams;

    expect(response.status).toBe(200);
    expect(body.feedback[0]).toMatchObject({
      id: feedbackId,
      studentName: 'Ada Okafor',
      studentLevel: 300,
      departmentName: 'Mechanical Engineering',
    });
    expect(body.feedback[0]).not.toHaveProperty('userId');
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('faculty_id')).toBe(`eq.${facultyId}`);
    expect(query.get('department_id')).toBe(`eq.${departmentId}`);
    expect(query.get('select')).toContain(
      'profiles(first_name,surname,level)',
    );
    expect(query.get('select')).not.toContain('phone');
    expect(query.get('select')).not.toContain('email');
    expect(query.get('select')).not.toContain('matric_no');
  });

  it('scopes Faculty feedback to the faculty without a department filter', async () => {
    mocks.getSession.mockResolvedValue(staffSession({
      role: 'faculty',
      departmentId: null,
      redirectTo: '/admin/faculty',
    }));
    fetchMock.mockResolvedValueOnce(Response.json([]));
    const response = await getAdminFeedback();
    const query = callUrl(0).searchParams;

    expect(response.status).toBe(200);
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('faculty_id')).toBe(`eq.${facultyId}`);
    expect(query.get('department_id')).toBeNull();
  });

  it('rejects the founder from the school-scoped feedback list', async () => {
    mocks.getSession.mockResolvedValue(founderSession());
    const response = await getAdminFeedback();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN_ROLE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lets the founder read feedback across schools', async () => {
    mocks.getSession.mockResolvedValue(founderSession());
    fetchMock.mockResolvedValueOnce(Response.json([
      feedbackRow(),
    ]));
    const response = await getFounderFeedback();
    const body = (await response.json()) as {
      feedback: Array<{
        studentName: string;
        studentLevel: number | null;
        schoolName: string;
      }>;
    };
    const query = callUrl(0).searchParams;

    expect(response.status).toBe(200);
    expect(body.feedback[0]).toMatchObject({
      studentName: 'Ada Okafor',
      studentLevel: 300,
      schoolName: 'Demo University',
    });
    expect(query.get('school_id')).toBeNull();
    expect(query.get('select')).toContain(
      'profiles(first_name,surname,level)',
    );
    expect(query.get('select')).not.toContain('phone');
    expect(query.get('select')).not.toContain('email');
    expect(query.get('select')).not.toContain('matric_no');
  });
});

describe('founder feedback level correction', () => {
  it('updates the student level from a feedback item and audit logs it', async () => {
    mocks.getSession.mockResolvedValue(founderSession());
    fetchMock
      .mockResolvedValueOnce(Response.json([
        {
          id: feedbackId,
          school_id: schoolId,
          user_id: studentId,
          profiles: {
            role: 'student',
            school_id: schoolId,
          },
        },
      ]))
      .mockResolvedValueOnce(Response.json([
        {
          id: studentId,
          level: 400,
        },
      ]));
    const response = await updateFeedbackLevel(
      jsonRequest(
        `/api/founder/feedback/${feedbackId}`,
        {
          level: 400,
        },
        'PATCH',
      ),
      contextForFeedback(),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      feedbackId,
      level: 400,
    });
    expect(callUrl(0).pathname).toBe('/rest/v1/feedback');
    expect(callUrl(1).pathname).toBe('/rest/v1/profiles');
    expect(callInit(1)?.method).toBe('PATCH');
    expect(callUrl(1).searchParams.get('id')).toBe(`eq.${studentId}`);
    expect(callUrl(1).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(1).searchParams.get('role')).toBe('eq.student');
    expect(callBody(1)).toEqual({
      level: 400,
    });
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'founder',
      actorId: founderId,
      action: 'feedback.level_corrected',
      summary:
        `Corrected student level for feedback ${feedbackId} to 400`,
    });
  });

  it('rejects invalid levels before reading feedback', async () => {
    mocks.getSession.mockResolvedValue(founderSession());
    const response = await updateFeedbackLevel(
      jsonRequest(
        `/api/founder/feedback/${feedbackId}`,
        {
          level: 350,
        },
        'PATCH',
      ),
      contextForFeedback(),
    );

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 404 and writes no audit entry for missing feedback', async () => {
    mocks.getSession.mockResolvedValue(founderSession());
    fetchMock.mockResolvedValueOnce(Response.json([]));
    const response = await updateFeedbackLevel(
      jsonRequest(
        `/api/founder/feedback/${feedbackId}`,
        {
          level: 400,
        },
        'PATCH',
      ),
      contextForFeedback(),
    );
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(404);
    expect(body.error.code).toBe('FEEDBACK_NOT_FOUND');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });
});
