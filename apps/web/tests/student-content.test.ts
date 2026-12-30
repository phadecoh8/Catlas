// @vitest-environment node
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  hasClassScope,
  loadStudentAnnouncements,
  loadStudentAssignments,
  loadStudentClassUpdate,
  loadStudentClassUpdates,
  loadStudentEvents,
} from '@/lib/student/content';
import type {
  AuthUser,
} from '@/lib/auth/types';

const fetchMock = vi.fn();

const config = {
  url: 'https://catlas.supabase.co',
  key: 'sb_secret_test',
};
const schoolId = '11111111-1111-4111-8111-111111111111';
const facultyId = '22222222-2222-4222-8222-222222222222';
const otherFacultyId = '33333333-3333-4333-8333-333333333333';
const departmentId = '44444444-4444-4444-8444-444444444444';
const otherDepartmentId = '55555555-5555-4555-8555-555555555555';
const recordId = '66666666-6666-4666-8666-666666666666';

const student: AuthUser = {
  id: 'student-1',
  email: 'student@example.com',
  name: 'Demo Student',
  firstName: 'Demo',
  surname: 'Student',
  phone: '',
  avatarUrl: '',
  school: 'Test School',
  schoolId,
  faculty: 'Test Faculty',
  facultyId,
  department: 'Test Department',
  departmentId,
  level: 300,
  role: 'student',
  provider: 'supabase',
  mustChangePassword: false,
  enrollmentStatus: 'accepted',
};

function callUrl(index: number): URL {
  const [url] = fetchMock.mock.calls[index] as [string];

  return new URL(url);
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('student announcement and event loaders', () => {
  it('filters announcements to the student audience', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        id: 'school-announcement',
        scope: 'school',
        title: 'School notice',
        body: 'Everyone.',
        ends_on: null,
        author_role: 'school',
        faculty_id: null,
        department_id: null,
        created_at: '2026-12-23T09:00:00Z',
      },
      {
        id: 'faculty-announcement',
        scope: 'faculty',
        title: 'Faculty notice',
        body: 'My faculty.',
        ends_on: null,
        author_role: 'faculty',
        faculty_id: facultyId,
        department_id: null,
        created_at: '2026-12-23T08:00:00Z',
      },
      {
        id: 'department-announcement',
        scope: 'department',
        title: 'Department notice',
        body: 'My department.',
        ends_on: null,
        author_role: 'hod',
        faculty_id: facultyId,
        department_id: departmentId,
        created_at: '2026-12-23T07:00:00Z',
      },
      {
        id: 'other-faculty',
        scope: 'faculty',
        title: 'Other faculty notice',
        body: 'Not for me.',
        ends_on: null,
        author_role: 'faculty',
        faculty_id: otherFacultyId,
        department_id: null,
        created_at: '2026-12-23T06:00:00Z',
      },
      {
        id: 'other-department',
        scope: 'department',
        title: 'Other department notice',
        body: 'Not for me.',
        ends_on: null,
        author_role: 'hod',
        faculty_id: facultyId,
        department_id: otherDepartmentId,
        created_at: '2026-12-23T05:00:00Z',
      },
    ]));
    const result = await loadStudentAnnouncements(config, student);

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.items.map((item) => {
      return item.id;
    })).toEqual([
      'school-announcement',
      'faculty-announcement',
      'department-announcement',
    ]);
    expect(result.items.map((item) => {
      return item.author;
    })).toEqual([
      'School administration',
      'Faculty administration',
      'Head of Department',
    ]);
    expect(callUrl(0).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(0).searchParams.get('and')).toContain('ends_on.gte.');
  });

  it('filters events to the student audience and trims optional text', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        id: 'faculty-event',
        scope: 'faculty',
        title: 'Faculty event',
        description: '  Description  ',
        venue: '  Main Hall ',
        author_role: 'faculty',
        starts_at: '2026-12-24T10:00:00+01:00',
        ends_at: null,
        faculty_id: facultyId,
        department_id: null,
      },
      {
        id: 'department-event',
        scope: 'department',
        title: 'Department event',
        description: null,
        venue: null,
        banner_url: 'https://res.cloudinary.com/demo/banner.jpg',
        location_type: 'outside',
        campus_location_id: null,
        campus_location_name: null,
        outside_location: '  Town Hall  ',
        author_role: 'hod',
        starts_at: '2026-12-25T10:00:00+01:00',
        ends_at: '2026-12-25T12:00:00+01:00',
        faculty_id: facultyId,
        department_id: departmentId,
      },
      {
        id: 'other-department-event',
        scope: 'department',
        title: 'Other event',
        description: 'Hidden',
        venue: 'Elsewhere',
        author_role: 'hod',
        starts_at: '2026-12-26T10:00:00+01:00',
        ends_at: null,
        faculty_id: facultyId,
        department_id: otherDepartmentId,
      },
    ]));
    const result = await loadStudentEvents(config, student);

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.items).toEqual([
      {
        id: 'faculty-event',
        title: 'Faculty event',
        description: 'Description',
        venue: 'Main Hall',
        bannerUrl: null,
        locationType: 'none',
        campusLocationName: '',
        outsideLocation: '',
        author: 'Faculty administration',
        startsAt: '2026-12-24T10:00:00+01:00',
        endsAt: null,
      },
      {
        id: 'department-event',
        title: 'Department event',
        description: '',
        venue: '',
        bannerUrl: 'https://res.cloudinary.com/demo/banner.jpg',
        locationType: 'outside',
        campusLocationName: '',
        outsideLocation: 'Town Hall',
        author: 'Head of Department',
        startsAt: '2026-12-25T10:00:00+01:00',
        endsAt: '2026-12-25T12:00:00+01:00',
      },
    ]);
    expect(callUrl(0).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(0).searchParams.get('select')).toContain('banner_url');
    expect(callUrl(0).searchParams.get('select'))
      .toContain('campus_location_name');
    expect(callUrl(0).searchParams.get('or')).toContain('scope.eq.school');
  });

  it('reports a missing school scope without querying', async () => {
    const result = await loadStudentAnnouncements(config, {
      ...student,
      schoolId: null,
    });

    expect(result).toEqual({
      ok: false,
      error: 'missing_scope',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('filters ended events from upcoming event lists', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([]));
    const result = await loadStudentEvents(config, student, true);

    expect(result).toEqual({
      ok: true,
      items: [],
    });
    expect(callUrl(0).searchParams.get('and')).toContain('ends_at.gte.');
    expect(callUrl(0).searchParams.get('and'))
      .toContain('ends_at.is.null');
    expect(callUrl(0).searchParams.get('and'))
      .toContain('starts_at.gte.');
  });
});

describe('student class and assignment loaders', () => {
  it('requires school, department and level for class content', () => {
    expect(hasClassScope(student)).toBe(true);
    expect(hasClassScope({
      ...student,
      level: null,
    })).toBe(false);
    expect(hasClassScope({
      ...student,
      departmentId: null,
    })).toBe(false);
  });

  it('loads class updates scoped to school, department and level', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        id: recordId,
        course_code: 'ENG 301',
        course_title: 'Engineering Mathematics',
        venue: 'Hall A',
        location_id: null,
        starts_at: '2026-12-24T10:00:00+01:00',
        ends_at: '2026-12-24T12:00:00+01:00',
        status: 'moved',
        previous_starts_at: null,
        previous_ends_at: null,
        previous_venue: 'Old Hall',
        notes: '  Bring notes. ',
      },
    ]));
    const result = await loadStudentClassUpdates(config, student);

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.items[0]).toEqual({
      id: recordId,
      courseCode: 'ENG 301',
      courseTitle: 'Engineering Mathematics',
      venue: 'Hall A',
      locationId: null,
      startsAt: '2026-12-24T10:00:00+01:00',
      endsAt: '2026-12-24T12:00:00+01:00',
      status: 'moved',
      previousStartsAt: null,
      previousEndsAt: null,
      previousVenue: 'Old Hall',
      notes: 'Bring notes.',
    });
    expect(callUrl(0).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(0).searchParams.get('department_id'))
      .toBe(`eq.${departmentId}`);
    expect(callUrl(0).searchParams.get('level')).toBe('eq.300');
    expect(callUrl(0).searchParams.get('and')).toContain('ends_at.gte.');
  });

  it('loads one class update only inside the student scope', async () => {
    const invalid = await loadStudentClassUpdate(
      config,
      student,
      'not-a-uuid',
    );

    expect(invalid).toEqual({
      ok: false,
      error: 'not_found',
    });
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(Response.json([
      {
        id: recordId,
        course_code: 'ENG 301',
        course_title: 'Engineering Mathematics',
        venue: 'Hall A',
        location_id: null,
        starts_at: '2026-12-24T10:00:00+01:00',
        ends_at: null,
        status: 'unexpected',
        previous_starts_at: null,
        previous_ends_at: null,
        previous_venue: null,
        notes: null,
      },
    ]));
    const found = await loadStudentClassUpdate(config, student, recordId);

    expect(found.ok).toBe(true);

    if (found.ok) {
      expect(found.item.status).toBe('scheduled');
      expect(found.item.notes).toBe('');
    }

    const query = callUrl(0).searchParams;

    expect(query.get('id')).toBe(`eq.${recordId}`);
    expect(query.get('school_id')).toBe(`eq.${schoolId}`);
    expect(query.get('department_id')).toBe(`eq.${departmentId}`);
    expect(query.get('level')).toBe('eq.300');
    expect(query.get('and')).toContain('ends_at.gte.');

    fetchMock.mockResolvedValueOnce(Response.json([]));
    expect(await loadStudentClassUpdate(config, student, recordId)).toEqual({
      ok: false,
      error: 'not_found',
    });
  });

  it('loads assignments scoped to school, department and level', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        id: recordId,
        course_code: 'ENG 301',
        title: 'Assignment one',
        deadline_at: '2026-12-30T23:59:00+01:00',
        submission_mode: 'online',
        submission_location_id: null,
        submission_details: '  Submit on Google Classroom. ',
        notes: '  Submit online. ',
      },
    ]));
    const result = await loadStudentAssignments(config, student);

    expect(result).toEqual({
      ok: true,
      items: [
        {
          id: recordId,
          courseCode: 'ENG 301',
          title: 'Assignment one',
          deadlineAt: '2026-12-30T23:59:00+01:00',
          submissionMode: 'online',
          submissionLocationId: null,
          submissionDetails: 'Submit on Google Classroom.',
          notes: 'Submit online.',
        },
      ],
    });
    expect(callUrl(0).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(0).searchParams.get('department_id'))
      .toBe(`eq.${departmentId}`);
    expect(callUrl(0).searchParams.get('level')).toBe('eq.300');
  });

  it('reports query failures for class content', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    const unavailable = await loadStudentAssignments(config, student);

    expect(unavailable).toEqual({
      ok: false,
      error: 'unavailable',
    });

    fetchMock.mockResolvedValueOnce(new Response('error', {
      status: 500,
    }));
    const failed = await loadStudentClassUpdates(config, student);

    expect(failed).toEqual({
      ok: false,
      error: 'query_failed',
    });
  });
});
