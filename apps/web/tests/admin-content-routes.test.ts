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
  GET as getAnnouncements,
  POST as createAnnouncement,
} from '@/app/api/admin/announcements/route';
import {
  DELETE as deleteAnnouncementById,
  PATCH as updateAnnouncementById,
} from '@/app/api/admin/announcements/[id]/route';
import {
  DELETE as deleteEventById,
  PATCH as updateEventById,
} from '@/app/api/admin/events/[id]/route';
import {
  POST as createEvent,
} from '@/app/api/admin/events/route';
import {
  DELETE as deleteAssignmentById,
  PATCH as updateAssignmentById,
} from '@/app/api/admin/assignments/[id]/route';
import {
  POST as createAssignment,
} from '@/app/api/admin/assignments/route';
import {
  POST as createClassUpdate,
} from '@/app/api/admin/class-updates/route';
import {
  DELETE as deleteClassUpdate,
  PATCH as updateClassUpdate,
} from '@/app/api/admin/class-updates/[id]/route';
import {
  PUT as updateSession,
} from '@/app/api/admin/session/route';

type FetchCall = [
  string,
  RequestInit | undefined,
];

const fetchMock = vi.fn();

const schoolId = '11111111-1111-4111-8111-111111111111';
const otherSchoolId = '99999999-9999-4999-8999-999999999999';
const facultyId = '22222222-2222-4222-8222-222222222222';
const otherFacultyId = '33333333-3333-4333-8333-333333333333';
const departmentId = '44444444-4444-4444-8444-444444444444';
const userId = '55555555-5555-4555-8555-555555555555';
const locationId = '66666666-6666-4666-8666-666666666666';
const recordId = '77777777-7777-4777-8777-777777777777';

function sessionFor(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: userId,
      email: 'staff@example.com',
      name: 'Staff User',
      firstName: 'Staff',
      surname: 'User',
      phone: '',
      avatarUrl: '',
      school: 'Test School',
      schoolId,
      faculty: 'Test Faculty',
      facultyId,
      department: 'Test Department',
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

function jsonRequest(
  body: unknown,
  method = 'POST',
) {
  return new Request('https://mycatlas.vercel.app/api/admin/content', {
    method,
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

function contextFor(id = recordId) {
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
  return JSON.parse(String(callInit(index)?.body)) as Record<string, unknown>;
}

function mockAcademicSession(endsOn = '2099-12-31') {
  return Response.json([
    {
      ends_on: endsOn,
    },
  ]);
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
});

describe('school academic sessions', () => {
  it('requires ordered dates for both semesters', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'school',
      facultyId: null,
      departmentId: null,
    }));
    const response = await updateSession(jsonRequest({
      semesterOneStartsOn: '2027-01-10',
      semesterOneEndsOn: '2027-05-30',
      semesterTwoStartsOn: '2027-05-01',
      semesterTwoEndsOn: '2027-10-30',
      nextStartsOn: '2027-11-01',
    }, 'PUT'));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('saves the semester ranges and locks the session through semester two', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'school',
      facultyId: null,
      departmentId: null,
    }));
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        id: recordId,
        name: '2027/2028 session',
        ends_on: '2027-10-30',
        semester_one_starts_on: '2027-01-10',
        semester_one_ends_on: '2027-05-30',
        semester_two_starts_on: '2027-06-10',
        semester_two_ends_on: '2027-10-30',
        next_starts_on: '2027-11-01',
        status: 'active',
        updated_at: '2026-12-30T09:00:00Z',
      },
    ]));
    const response = await updateSession(jsonRequest({
      name: '2027/2028 session',
      semesterOneStartsOn: '2027-01-10',
      semesterOneEndsOn: '2027-05-30',
      semesterTwoStartsOn: '2027-06-10',
      semesterTwoEndsOn: '2027-10-30',
      nextStartsOn: '2027-11-01',
    }, 'PUT'));

    expect(response.status).toBe(200);
    expect(callBody(0)).toMatchObject({
      ends_on: '2027-10-30',
      semester_one_starts_on: '2027-01-10',
      semester_one_ends_on: '2027-05-30',
      semester_two_starts_on: '2027-06-10',
      semester_two_ends_on: '2027-10-30',
      next_starts_on: '2027-11-01',
    });
  });
});

describe('admin content access', () => {
  it('requires a signed-in user', async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await getAnnouncements();

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects roles that cannot post announcements', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
    }));
    const response = await getAnnouncements();
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN_ROLE');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('admin announcements', () => {
  it('requires an announcement end date', async () => {
    const response = await createAnnouncement(jsonRequest({
      title: 'Department notice',
      body: 'Read this.',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses the poster session scope and ignores client scope fields', async () => {
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
          scope: 'department',
          title: 'Department notice',
          body: 'Read this.',
          ends_on: '2027-01-15',
          author_role: 'hod',
          faculty_id: facultyId,
          department_id: departmentId,
          created_at: '2026-12-23T09:00:00Z',
          updated_at: '2026-12-23T09:00:00Z',
          faculties: null,
          departments: null,
        },
      ], {
        status: 201,
      }));
    const response = await createAnnouncement(jsonRequest({
      title: 'Department notice',
      body: 'Read this.',
      endsOn: '2027-01-15',
      schoolId: otherSchoolId,
      facultyId: otherFacultyId,
      departmentId: otherFacultyId,
      scope: 'school',
      authorRole: 'school',
    }));
    const body = (await response.json()) as {
      announcement: {
        id: string;
        scope: string;
      };
    };

    expect(response.status).toBe(201);
    expect(body.announcement.id).toBe(recordId);
    expect(body.announcement.scope).toBe('department');
    expect(callUrl(0).pathname).toBe('/rest/v1/academic_sessions');
    expect(callUrl(1).pathname).toBe('/rest/v1/announcements');
    expect(callBody(1)).toMatchObject({
      school_id: schoolId,
      faculty_id: facultyId,
      department_id: departmentId,
      scope: 'department',
      author_role: 'hod',
      title: 'Department notice',
      body: 'Read this.',
      ends_on: '2027-01-15',
      posted_by: userId,
    });
    expect(callBody(1)).not.toHaveProperty('schoolId');
    expect(callBody(1)).not.toHaveProperty('authorRole');
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'hod',
      actorId: userId,
      action: 'announcement.created',
      summary: `Posted announcement ${recordId}`,
    });
  });

  it('blocks announcements once the academic session has ended', async () => {
    fetchMock.mockResolvedValueOnce(mockAcademicSession('2000-01-01'));
    const response = await createAnnouncement(jsonRequest({
      title: 'Late notice',
      body: 'Too late.',
      endsOn: '2027-01-15',
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(423);
    expect(body.error.code).toBe('SESSION_LOCKED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('scopes Faculty announcement lists to their own faculty', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'faculty',
      departmentId: null,
      redirectTo: '/admin/faculty',
    }));
    fetchMock.mockResolvedValueOnce(Response.json([]));
    const response = await getAnnouncements();
    const query = callUrl(0).searchParams;

    expect(response.status).toBe(200);
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('scope')).toBe('eq.faculty');
    expect(query.get('faculty_id')).toBe(`eq.${facultyId}`);
    expect(query.get('department_id')).toBeNull();
  });
});

describe('admin events', () => {
  it('rejects events that end before they start', async () => {
    const response = await createEvent(jsonRequest({
      title: 'Bad event',
      startsAt: '2026-12-23T10:00:00+01:00',
      endsAt: '2026-12-23T09:00:00+01:00',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires events to have an end date and time', async () => {
    const response = await createEvent(jsonRequest({
      title: 'Event without end',
      startsAt: '2027-01-10T10:00:00+01:00',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts Faculty events as faculty announcements and events', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'faculty',
      departmentId: null,
      redirectTo: '/admin/faculty',
    }));
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
          scope: 'faculty',
          title: 'Faculty event',
          description: 'Details',
          venue: 'Main Hall',
          starts_at: '2026-12-24T10:00:00+01:00',
          ends_at: '2026-12-24T12:00:00+01:00',
          author_role: 'faculty',
          created_at: '2026-12-23T09:00:00Z',
          updated_at: '2026-12-23T09:00:00Z',
        },
      ], {
        status: 201,
      }));
    const response = await createEvent(jsonRequest({
      title: 'Faculty event',
      description: 'Details',
      venue: 'Main Hall',
      startsAt: '2026-12-24T10:00:00+01:00',
      endsAt: '2026-12-24T12:00:00+01:00',
      schoolId: otherSchoolId,
    }));

    expect(response.status).toBe(201);
    expect(callBody(1)).toMatchObject({
      school_id: schoolId,
      faculty_id: facultyId,
      department_id: null,
      scope: 'faculty',
      author_role: 'faculty',
      venue: 'Main Hall',
    });
  });
});

describe('admin assignments and class updates', () => {
  it('allows only class governors to post assignments', async () => {
    const response = await createAssignment(jsonRequest({
      courseCode: 'ENG 101',
      title: 'Assignment one',
      deadlineAt: '2026-12-24T10:00:00+01:00',
    }));

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses governor scope and rejects locations outside the school', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([]));
    const response = await createAssignment(jsonRequest({
      courseCode: 'ENG 301',
      title: 'Assignment one',
      deadlineAt: '2026-12-24T10:00:00+01:00',
      submissionLocationId: locationId,
      schoolId: otherSchoolId,
      level: 100,
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_LOCATION');
    expect(callUrl(1).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('creates assignments with the governor department and level', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: locationId,
        },
      ]))
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
          course_code: 'ENG 301',
          title: 'Assignment one',
          deadline_at: '2026-12-24T10:00:00+01:00',
          submission_location_id: locationId,
          notes: 'Submit early.',
          created_at: '2026-12-23T09:00:00Z',
          updated_at: '2026-12-23T09:00:00Z',
        },
      ], {
        status: 201,
      }));
    const response = await createAssignment(jsonRequest({
      courseCode: 'ENG 301',
      title: 'Assignment one',
      deadlineAt: '2026-12-24T10:00:00+01:00',
      submissionLocationId: locationId,
      notes: 'Submit early.',
      schoolId: otherSchoolId,
      departmentId: otherFacultyId,
      level: 100,
    }));

    expect(response.status).toBe(201);
    expect(callBody(2)).toMatchObject({
      school_id: schoolId,
      faculty_id: facultyId,
      department_id: departmentId,
      level: 300,
      submission_location_id: locationId,
      posted_by: userId,
    });
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'class_governor',
      actorId: userId,
      action: 'assignment.created',
      summary: `Posted assignment ${recordId}`,
    });
  });

  it('requires previous details for a moved class update', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    const response = await createClassUpdate(jsonRequest({
      courseCode: 'ENG 301',
      courseTitle: 'Engineering Mathematics',
      venue: 'Hall A',
      startsAt: '2026-12-24T10:00:00+01:00',
      endsAt: '2026-12-24T12:00:00+01:00',
      status: 'moved',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('scopes class update edits to the governor department and level', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([]));
    const response = await updateClassUpdate(
      new Request(
        `https://mycatlas.vercel.app/api/admin/class-updates/${recordId}`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            venue: 'Hall B',
            startsAt: '2026-12-24T11:00:00+01:00',
            endsAt: '2026-12-24T12:00:00+01:00',
            status: 'scheduled',
          }),
        },
      ),
      {
        params: Promise.resolve({
          id: recordId,
        }),
      },
    );
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(404);
    expect(body.error.code).toBe('CLASS_UPDATE_NOT_FOUND');
    expect(callInit(1)?.method).toBe('PATCH');
    expect(callUrl(1).searchParams.get('id')).toBe(`eq.${recordId}`);
    expect(callUrl(1).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(1).searchParams.get('department_id'))
      .toBe(`eq.${departmentId}`);
    expect(callUrl(1).searchParams.get('level')).toBe('eq.300');
  });
});

describe('admin content edit and delete', () => {
  it('edits an announcement inside the poster scope and audit logs it', async () => {
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
          banner_public_id: null,
        },
      ]))
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
          scope: 'department',
          title: 'Updated notice',
          body: 'Updated body.',
          ends_on: '2027-01-15',
          author_role: 'hod',
          faculty_id: facultyId,
          department_id: departmentId,
          created_at: '2026-12-23T09:00:00Z',
          updated_at: '2026-12-23T10:00:00Z',
          faculties: null,
          departments: null,
        },
      ]));
    const response = await updateAnnouncementById(
      jsonRequest({
        title: 'Updated notice',
        body: 'Updated body.',
        endsOn: '2027-01-15',
        schoolId: otherSchoolId,
        scope: 'school',
      }, 'PATCH'),
      contextFor(),
    );
    const body = (await response.json()) as {
      announcement: {
        id: string;
        title: string;
      };
    };
    const query = callUrl(2).searchParams;

    expect(response.status).toBe(200);
    expect(body.announcement.id).toBe(recordId);
    expect(body.announcement.title).toBe('Updated notice');
    expect(callInit(2)?.method).toBe('PATCH');
    expect(query.get('id')).toBe(`eq.${recordId}`);
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('scope')).toBe('eq.department');
    expect(query.get('department_id')).toBe(`eq.${departmentId}`);
    expect(callBody(2)).toEqual({
      title: 'Updated notice',
      body: 'Updated body.',
      banner_url: null,
      banner_public_id: null,
      ends_on: '2027-01-15',
    });
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'hod',
      actorId: userId,
      action: 'announcement.updated',
      summary: `Updated announcement ${recordId}`,
    });
  });

  it('returns 404 when deleting an announcement outside the poster scope', async () => {
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([]));
    const response = await deleteAnnouncementById(
      new Request(
        `https://mycatlas.vercel.app/api/admin/announcements/${recordId}`,
        {
          method: 'DELETE',
        },
      ),
      contextFor(),
    );
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };
    const query = callUrl(1).searchParams;

    expect(response.status).toBe(404);
    expect(body.error.code).toBe('ANNOUNCEMENT_NOT_FOUND');
    expect(query.get('id')).toBe(`eq.${recordId}`);
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('scope')).toBe('eq.department');
    expect(query.get('department_id')).toBe(`eq.${departmentId}`);
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('edits an event and clears empty optional fields', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'faculty',
      departmentId: null,
      redirectTo: '/admin/faculty',
    }));
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
          banner_public_id: null,
        },
      ]))
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
          scope: 'faculty',
          title: 'Updated event',
          description: null,
          venue: null,
          starts_at: '2026-12-24T10:00:00+01:00',
          ends_at: '2026-12-24T12:00:00+01:00',
          author_role: 'faculty',
          created_at: '2026-12-23T09:00:00Z',
          updated_at: '2026-12-23T10:00:00Z',
        },
      ]));
    const response = await updateEventById(
      jsonRequest({
        title: 'Updated event',
        description: '   ',
        venue: '',
        startsAt: '2026-12-24T10:00:00+01:00',
        endsAt: '2026-12-24T12:00:00+01:00',
      }, 'PATCH'),
      contextFor(),
    );
    const body = (await response.json()) as {
      event: {
        title: string;
        description: string;
        venue: string;
      };
    };
    const query = callUrl(2).searchParams;

    expect(response.status).toBe(200);
    expect(body.event.title).toBe('Updated event');
    expect(body.event.description).toBe('');
    expect(body.event.venue).toBe('');
    expect(query.get('scope')).toBe('eq.faculty');
    expect(query.get('faculty_id')).toBe(`eq.${facultyId}`);
    expect(callBody(2)).toMatchObject({
      title: 'Updated event',
      description: null,
      venue: null,
      banner_url: null,
      banner_public_id: null,
      location_type: 'none',
      campus_location_id: null,
      campus_location_name: null,
      outside_location: null,
      ends_at: '2026-12-24T12:00:00+01:00',
    });
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'event.updated',
        summary: `Updated event ${recordId}`,
      }),
    );
  });

  it('saves a campus event location from the same school', async () => {
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: locationId,
          name: 'Main Hall',
        },
      ]))
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
          scope: 'department',
          title: 'Campus event',
          description: 'Details',
          venue: 'Room 2',
          banner_url: 'https://res.cloudinary.com/demo/banner.jpg',
          banner_public_id: `catlas/${schoolId}/event-banners/banner`,
          location_type: 'campus',
          campus_location_id: locationId,
          campus_location_name: 'Main Hall',
          outside_location: null,
          starts_at: '2026-12-24T10:00:00+01:00',
          ends_at: '2026-12-24T12:00:00+01:00',
          author_role: 'hod',
          created_at: '2026-12-23T09:00:00Z',
          updated_at: '2026-12-23T09:00:00Z',
        },
      ], {
        status: 201,
      }));
    const response = await createEvent(jsonRequest({
      title: 'Campus event',
      description: 'Details',
      venue: 'Room 2',
      bannerUrl: 'https://res.cloudinary.com/demo/banner.jpg',
      bannerPublicId: `catlas/${schoolId}/event-banners/banner`,
      locationType: 'campus',
      campusLocationId: locationId,
      outsideLocation: 'Ignored outside place',
      startsAt: '2026-12-24T10:00:00+01:00',
      endsAt: '2026-12-24T12:00:00+01:00',
    }));
    const body = (await response.json()) as {
      event: {
        locationType: string;
        campusLocationName: string;
        bannerUrl: string;
      };
    };

    expect(response.status).toBe(201);
    expect(body.event).toMatchObject({
      locationType: 'campus',
      campusLocationName: 'Main Hall',
      bannerUrl: 'https://res.cloudinary.com/demo/banner.jpg',
    });
    expect(callUrl(1).pathname).toBe('/rest/v1/buildings');
    expect(callUrl(1).searchParams.get('school_id'))
      .toBe(`eq.${schoolId}`);
    expect(callBody(2)).toMatchObject({
      banner_url: 'https://res.cloudinary.com/demo/banner.jpg',
      banner_public_id: `catlas/${schoolId}/event-banners/banner`,
      location_type: 'campus',
      campus_location_id: locationId,
      campus_location_name: 'Main Hall',
      outside_location: null,
      venue: 'Room 2',
    });
  });

  it('rejects a campus event location outside the school', async () => {
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([]));
    const response = await createEvent(jsonRequest({
      title: 'Wrong school event',
      locationType: 'campus',
      campusLocationId: locationId,
      startsAt: '2026-12-24T10:00:00+01:00',
      endsAt: '2026-12-24T12:00:00+01:00',
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_LOCATION');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('requires outside-campus location text for outside events', async () => {
    const response = await createEvent(jsonRequest({
      title: 'Town event',
      locationType: 'outside',
      outsideLocation: '   ',
      startsAt: '2026-12-24T10:00:00+01:00',
      endsAt: '2026-12-24T12:00:00+01:00',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('deletes an event inside scope and audit logs it', async () => {
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
        },
      ]));
    const response = await deleteEventById(
      new Request(
        `https://mycatlas.vercel.app/api/admin/events/${recordId}`,
        {
          method: 'DELETE',
        },
      ),
      contextFor(),
    );
    const query = callUrl(1).searchParams;

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      deletedId: recordId,
    });
    expect(callInit(1)?.method).toBe('DELETE');
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('scope')).toBe('eq.department');
    expect(query.get('department_id')).toBe(`eq.${departmentId}`);
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'event.deleted',
        summary: `Deleted event ${recordId}`,
      }),
    );
  });

  it('scopes assignment edits to the governor department and level', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([]));
    const response = await updateAssignmentById(
      jsonRequest({
        courseCode: 'ENG 301',
        title: 'Updated assignment',
        deadlineAt: '2026-12-30T10:00:00+01:00',
        submissionMode: 'online',
        submissionDetails: '  Submit on Google Classroom.  ',
        notes: '  ',
      }, 'PATCH'),
      contextFor(),
    );
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };
    const query = callUrl(1).searchParams;

    expect(response.status).toBe(404);
    expect(body.error.code).toBe('ASSIGNMENT_NOT_FOUND');
    expect(query.get('id')).toBe(`eq.${recordId}`);
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('department_id')).toBe(`eq.${departmentId}`);
    expect(query.get('level')).toBe('eq.300');
    expect(callBody(1)).toMatchObject({
      course_code: 'ENG 301',
      title: 'Updated assignment',
      submission_mode: 'online',
      submission_location_id: null,
      submission_details: 'Submit on Google Classroom.',
      notes: null,
    });
  });

  it('creates online assignments without a campus place', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
          course_code: 'ENG 301',
          title: 'Online assignment',
          deadline_at: '2026-12-24T10:00:00+01:00',
          submission_mode: 'online',
          submission_location_id: null,
          submission_details: 'Use code ABC123.',
          notes: null,
          created_at: '2026-12-23T09:00:00Z',
          updated_at: '2026-12-23T09:00:00Z',
        },
      ], {
        status: 201,
      }));
    const response = await createAssignment(jsonRequest({
      courseCode: 'ENG 301',
      title: 'Online assignment',
      deadlineAt: '2026-12-24T10:00:00+01:00',
      submissionMode: 'online',
      submissionDetails: 'Use code ABC123.',
    }));

    expect(response.status).toBe(201);
    expect(callBody(1)).toMatchObject({
      submission_mode: 'online',
      submission_location_id: null,
      submission_details: 'Use code ABC123.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects in-school assignments without a submission place', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    const response = await createAssignment(jsonRequest({
      courseCode: 'ENG 301',
      title: 'In-school assignment',
      deadlineAt: '2026-12-24T10:00:00+01:00',
      submissionMode: 'in_school',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('deletes an assignment inside scope and audit logs it', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
        },
      ]));
    const response = await deleteAssignmentById(
      new Request(
        `https://mycatlas.vercel.app/api/admin/assignments/${recordId}`,
        {
          method: 'DELETE',
        },
      ),
      contextFor(),
    );
    const query = callUrl(1).searchParams;

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      deletedId: recordId,
    });
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('department_id')).toBe(`eq.${departmentId}`);
    expect(query.get('level')).toBe('eq.300');
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'assignment.deleted',
        summary: `Deleted assignment ${recordId}`,
      }),
    );
  });

  it('blocks class update deletion when the session has ended', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    fetchMock.mockResolvedValueOnce(mockAcademicSession('2000-01-01'));
    const response = await deleteClassUpdate(
      new Request(
        `https://mycatlas.vercel.app/api/admin/class-updates/${recordId}`,
        {
          method: 'DELETE',
        },
      ),
      contextFor(),
    );
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(423);
    expect(body.error.code).toBe('SESSION_LOCKED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('deletes a class update inside scope and audit logs it', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'class_governor',
      level: 300,
      redirectTo: '/admin/governor',
    }));
    fetchMock
      .mockResolvedValueOnce(mockAcademicSession())
      .mockResolvedValueOnce(Response.json([
        {
          id: recordId,
        },
      ]));
    const response = await deleteClassUpdate(
      new Request(
        `https://mycatlas.vercel.app/api/admin/class-updates/${recordId}`,
        {
          method: 'DELETE',
        },
      ),
      contextFor(),
    );
    const query = callUrl(1).searchParams;

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      deletedId: recordId,
    });
    expect(callInit(1)?.method).toBe('DELETE');
    expect(query.get('id')).toBe(`eq.${recordId}`);
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('department_id')).toBe(`eq.${departmentId}`);
    expect(query.get('level')).toBe('eq.300');
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'class_governor',
      actorId: userId,
      action: 'class_update.deleted',
      summary: `Deleted class update ${recordId}`,
    });
  });
});
