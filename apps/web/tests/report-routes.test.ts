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
  GET as getAdminReports,
} from '@/app/api/admin/reports/route';
import {
  PATCH as updateAdminReport,
} from '@/app/api/admin/reports/[id]/route';
import {
  GET as getFounderReports,
} from '@/app/api/founder/reports/route';
import {
  POST as createReport,
} from '@/app/api/student/reports/route';

type FetchCall = [
  string,
  RequestInit | undefined,
];

const fetchMock = vi.fn();
const schoolId = '11111111-1111-4111-8111-111111111111';
const otherSchoolId = '22222222-2222-4222-8222-222222222222';
const facultyId = '33333333-3333-4333-8333-333333333333';
const departmentId = '44444444-4444-4444-8444-444444444444';
const studentId = '55555555-5555-4555-8555-555555555555';
const locationId = '66666666-6666-4666-8666-666666666666';
const reportId = '77777777-7777-4777-8777-777777777777';
const staffId = '88888888-8888-4888-8888-888888888888';
const founderId = 'founder-1';

function sessionFor(
  role: string,
  overrides: Record<string, unknown> = {
  },
) {
  return {
    user: {
      id: role === 'founder'
        ? founderId
        : role === 'student'
          ? studentId
          : staffId,
      email: `${role}@example.com`,
      name: 'Demo User',
      firstName: 'Demo',
      surname: 'User',
      phone: '',
      avatarUrl: '',
      school: 'Demo University',
      schoolId: role === 'founder' ? null : schoolId,
      faculty: 'Engineering',
      facultyId,
      department: 'Mechanical Engineering',
      departmentId,
      level: role === 'student' ? 300 : null,
      role,
      provider: 'supabase',
      mustChangePassword: false,
      enrollmentStatus: role === 'student' ? 'accepted' : null,
      ...overrides,
    },
    redirectTo: '/',
  };
}

function reportRow(overrides: Record<string, unknown> = {
}) {
  return {
    id: reportId,
    school_id: schoolId,
    location_id: locationId,
    location_name: 'Main Library',
    reporter_id: studentId,
    type: 'wrong_details',
    note: 'Room is on first floor.',
    status: 'open',
    created_at: '2026-12-24T09:00:00Z',
    updated_at: '2026-12-24T09:00:00Z',
    profiles: {
      first_name: 'Ada',
      surname: 'Okafor',
      level: 300,
    },
    schools: {
      name: 'Demo University',
    },
    ...overrides,
  };
}

function jsonRequest(
  url: string,
  body: unknown,
  method = 'POST',
) {
  return new Request(`https://mycatlas.vercel.app${url}`, {
    method,
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

function callUrl(index: number): URL {
  const call = fetchMock.mock.calls[index] as FetchCall;

  return new URL(call[0]);
}

function callBody(index: number): Record<string, unknown> {
  const call = fetchMock.mock.calls[index] as FetchCall;

  return JSON.parse(String(call[1]?.body)) as Record<string, unknown>;
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.writeAuditEntry.mockReset();
  mocks.writeAuditEntry.mockResolvedValue(true);
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
});

describe('student report route', () => {
  it('snapshots a place in the student school and creates a report', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('student'));
    fetchMock
      .mockResolvedValueOnce(Response.json([
        {
          id: locationId,
          name: 'Main Library',
        },
      ]))
      .mockResolvedValueOnce(Response.json([
        reportRow(),
      ], {
        status: 201,
      }));
    const response = await createReport(jsonRequest('/api/student/reports', {
      locationId,
      type: 'wrong_details',
      note: '  Room is on first floor.  ',
    }));
    const body = (await response.json()) as {
      report: {
        locationName: string;
        typeLabel: string;
        note: string;
        status: string;
        reporterName: string;
        schoolName: string;
      };
    };

    expect(response.status).toBe(201);
    expect(callUrl(0).pathname).toBe('/rest/v1/buildings');
    expect(callUrl(0).searchParams.get('school_id'))
      .toBe(`eq.${schoolId}`);
    expect(callBody(1)).toEqual({
      school_id: schoolId,
      location_id: locationId,
      location_name: 'Main Library',
      reporter_id: studentId,
      type: 'wrong_details',
      note: 'Room is on first floor.',
    });
    expect(body.report).toMatchObject({
      locationName: 'Main Library',
      typeLabel: 'Wrong office or room details',
      note: 'Room is on first floor.',
      status: 'open',
      reporterName: 'Ada Okafor',
      schoolName: 'Demo University',
    });
  });

  it('rejects places outside the student school', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('student'));
    fetchMock
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([]));
    const response = await createReport(jsonRequest('/api/student/reports', {
      locationId,
      type: 'wrong_location',
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_LOCATION');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(callUrl(1).searchParams.get('school_id'))
      .toBe(`eq.${schoolId}`);
  });

  it('rejects an unknown report type before querying', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('student'));
    const response = await createReport(jsonRequest('/api/student/reports', {
      locationId,
      type: 'not-a-type',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('admin report routes', () => {
  it('lists only reports for the School dashboard school', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('school'));
    fetchMock.mockResolvedValueOnce(Response.json([
      reportRow(),
    ]));
    const response = await getAdminReports();
    const body = (await response.json()) as {
      reports: Array<{
        id: string;
        locationName: string;
      }>;
    };

    expect(response.status).toBe(200);
    expect(callUrl(0).searchParams.get('school_id'))
      .toBe(`eq.${schoolId}`);
    expect(body.reports).toEqual([
      expect.objectContaining({
        id: reportId,
        locationName: 'Main Library',
      }),
    ]);
  });

  it('blocks roles outside the School dashboard', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('hod'));
    const response = await getAdminReports();

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('updates a scoped report status and audit logs it', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('school'));
    fetchMock.mockResolvedValueOnce(Response.json([
      reportRow({
        status: 'resolved',
      }),
    ]));
    const response = await updateAdminReport(
      jsonRequest(`/api/admin/reports/${reportId}`, {
        status: 'resolved',
      }, 'PATCH'),
      {
        params: Promise.resolve({
          id: reportId,
        }),
      },
    );
    const body = (await response.json()) as {
      report: {
        status: string;
      };
    };

    expect(response.status).toBe(200);
    expect(body.report.status).toBe('resolved');
    expect(callUrl(0).searchParams.get('id')).toBe(`eq.${reportId}`);
    expect(callUrl(0).searchParams.get('school_id'))
      .toBe(`eq.${schoolId}`);
    expect(callBody(0)).toEqual({
      status: 'resolved',
    });
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: staffId,
      action: 'report.updated',
      summary: `Updated report ${reportId} to resolved`,
    });
  });

  it('rejects an invalid report status', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('school'));
    const response = await updateAdminReport(
      jsonRequest(`/api/admin/reports/${reportId}`, {
        status: 'closed',
      }, 'PATCH'),
      {
        params: Promise.resolve({
          id: reportId,
        }),
      },
    );

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('founder report route', () => {
  it('lists reports across schools for the founder', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('founder'));
    fetchMock.mockResolvedValueOnce(Response.json([
      reportRow(),
      reportRow({
        id: '99999999-9999-4999-8999-999999999999',
        school_id: otherSchoolId,
      }),
    ]));
    const response = await getFounderReports();
    const body = (await response.json()) as {
      reports: Array<{
        id: string;
      }>;
    };

    expect(response.status).toBe(200);
    expect(callUrl(0).searchParams.get('school_id')).toBeNull();
    expect(body.reports).toHaveLength(2);
  });

  it('blocks non-founder accounts', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('school'));
    const response = await getFounderReports();

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
