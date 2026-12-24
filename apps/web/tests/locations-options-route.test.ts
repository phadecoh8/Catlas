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
} from '@/app/api/admin/locations/options/route';

type FetchCall = [
  string,
  RequestInit | undefined,
];

const fetchMock = vi.fn();
const schoolId = '11111111-1111-4111-8111-111111111111';
const buildingId = '22222222-2222-4222-8222-222222222222';
const locationId = '33333333-3333-4333-8333-333333333333';

function sessionFor(role: string) {
  return {
    user: {
      id: 'user-1',
      email: 'user@example.com',
      name: 'Demo User',
      firstName: 'Demo',
      surname: 'User',
      phone: '',
      avatarUrl: '',
      school: 'Demo University',
      schoolId,
      faculty: 'Engineering',
      facultyId: '44444444-4444-4444-8444-444444444444',
      department: 'Mechanical Engineering',
      departmentId: '55555555-5555-4555-8555-555555555555',
      level: role === 'class_governor' ? 300 : null,
      role,
      provider: 'supabase',
      mustChangePassword: false,
    },
    redirectTo: '/',
  };
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(sessionFor('class_governor'));
  fetchMock.mockReset();
  fetchMock.mockResolvedValueOnce(Response.json([
    {
      id: buildingId,
      name: 'Science Block',
    },
  ])).mockResolvedValueOnce(Response.json([
    {
      id: locationId,
      name: 'Lab 1',
      category: ' Laboratory ',
      buildings: {
        name: 'Science Block',
      },
    },
  ]));
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
});

describe('admin location options route', () => {
  it('returns school buildings and locations for pickers', async () => {
    const response = await GET();
    const body = (await response.json()) as {
      locations: Array<{
        id: string;
        name: string;
        kind: string;
        buildingName: string;
      }>;
    };

    expect(response.status).toBe(200);
    expect(body.locations).toEqual([
      {
        id: buildingId,
        name: 'Science Block',
        category: '',
        kind: 'building',
        buildingName: '',
      },
      {
        id: locationId,
        name: 'Lab 1',
        category: 'Laboratory',
        kind: 'location',
        buildingName: 'Science Block',
      },
    ]);

    const [buildingsUrl] = fetchMock.mock.calls[0] as FetchCall;
    const [locationsUrl] = fetchMock.mock.calls[1] as FetchCall;

    expect(new URL(buildingsUrl).searchParams.get('school_id'))
      .toBe(`eq.${schoolId}`);
    expect(new URL(locationsUrl).searchParams.get('school_id'))
      .toBe(`eq.${schoolId}`);
  });

  it('blocks student accounts', async () => {
    mocks.getSession.mockResolvedValue(sessionFor('student'));
    const response = await GET();

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires a temporary password change first', async () => {
    mocks.getSession.mockResolvedValue({
      ...sessionFor('school'),
      user: {
        ...sessionFor('school').user,
        mustChangePassword: true,
      },
    });
    const response = await GET();

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
