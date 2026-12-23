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
  PATCH,
} from '@/app/api/auth/password/route';

const fetchMock = vi.fn();

function changeRequest(body: unknown) {
  return new Request('https://mycatlas.vercel.app/api/auth/password', {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

const validBody = {
  currentPassword: 'temporary-password',
  newPassword: 'a-new-long-password',
};

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue({
    user: {
      id: 'user-1',
      email: 'school@example.com',
      role: 'school',
      schoolId: 'school-1',
      mustChangePassword: true,
    },
    redirectTo: '/change-password',
  });
  mocks.writeAuditEntry.mockReset();
  mocks.writeAuditEntry.mockResolvedValue(true);
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('password change route', () => {
  it('requires a signed-in session', async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await PATCH(changeRequest(validBody));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires a new password of at least twelve characters', async () => {
    const response = await PATCH(changeRequest({
      currentPassword: 'temporary-password',
      newPassword: 'short',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a wrong current password', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 400,
    }));
    const response = await PATCH(changeRequest(validBody));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('INVALID_PASSWORD');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('updates the password, clears the flag and audits the change', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('{}', {
        status: 200,
      }))
      .mockResolvedValueOnce(new Response('{}', {
        status: 200,
      }))
      .mockResolvedValueOnce(new Response(null, {
        status: 204,
      }));
    const response = await PATCH(changeRequest(validBody));
    const body = (await response.json()) as {
      message: string;
      redirectTo: string;
    };

    expect(response.status).toBe(200);
    expect(body.message).toBe('Password updated.');
    expect(body.redirectTo).toBe('/admin/school');
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [verifyUrl, verifyOptions] = fetchMock.mock.calls[0] as [
      string,
      {
        body: string;
      },
    ];

    expect(verifyUrl).toBe(
      'https://catlas.supabase.co/auth/v1/token?grant_type=password',
    );
    expect(JSON.parse(verifyOptions.body)).toEqual({
      email: 'school@example.com',
      password: 'temporary-password',
    });

    const [updateUrl, updateOptions] = fetchMock.mock.calls[1] as [
      string,
      {
        body: string;
        headers: Record<string, string>;
        method: string;
      },
    ];

    expect(updateUrl).toBe(
      'https://catlas.supabase.co/auth/v1/admin/users/user-1',
    );
    expect(updateOptions.method).toBe('PUT');
    expect(updateOptions.headers.Authorization).toBe('Bearer sb_secret_test');
    expect(JSON.parse(updateOptions.body)).toEqual({
      password: 'a-new-long-password',
    });

    const [profileUrl, profileOptions] = fetchMock.mock.calls[2] as [
      string,
      {
        body: string;
        method: string;
      },
    ];

    expect(profileUrl).toBe(
      'https://catlas.supabase.co/rest/v1/profiles?id=eq.user-1',
    );
    expect(profileOptions.method).toBe('PATCH');
    expect(JSON.parse(profileOptions.body)).toEqual({
      must_change_password: false,
    });

    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'auth',
      action: 'auth.password_changed',
      summary: 'Password changed',
      schoolId: 'school-1',
      actorRole: 'school',
      actorId: 'user-1',
    });
  });

  it('reports when the profile flag could not be cleared', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('{}', {
        status: 200,
      }))
      .mockResolvedValueOnce(new Response('{}', {
        status: 200,
      }))
      .mockResolvedValueOnce(new Response('{}', {
        status: 500,
      }));
    const response = await PATCH(changeRequest(validBody));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(502);
    expect(body.error.code).toBe('PASSWORD_CHANGE_INCOMPLETE');
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('reports when password verification is rate limited', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 429,
    }));
    const response = await PATCH(changeRequest(validBody));

    expect(response.status).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
