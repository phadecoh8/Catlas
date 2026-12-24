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
  POST,
} from '@/app/api/auth/reset-password/route';

const fetchMock = vi.fn();

function resetRequest(body: unknown) {
  return new Request('https://mycatlas.vercel.app/api/auth/reset-password', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue({
    user: {
      id: 'user-1',
      email: 'student@example.com',
      role: 'student',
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

describe('password reset route', () => {
  it('requires a verified recovery session', async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await POST(resetRequest({
      newPassword: 'a-new-long-password',
    }));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires a new password of at least twelve characters', async () => {
    const response = await POST(resetRequest({
      newPassword: 'short',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('updates the password, clears the flag and audits the reset', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('{}', {
        status: 200,
      }))
      .mockResolvedValueOnce(new Response(null, {
        status: 204,
      }));
    const response = await POST(resetRequest({
      newPassword: 'a-new-long-password',
    }));
    const body = (await response.json()) as {
      message: string;
      redirectTo: string;
    };

    expect(response.status).toBe(200);
    expect(body.message).toBe('Password updated.');
    expect(body.redirectTo).toBe('/home');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [updateUrl, updateOptions] = fetchMock.mock.calls[0] as [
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

    const [profileUrl, profileOptions] = fetchMock.mock.calls[1] as [
      string,
      {
        body: string;
        headers: Record<string, string>;
        method: string;
      },
    ];

    expect(profileUrl).toBe(
      'https://catlas.supabase.co/rest/v1/profiles?id=eq.user-1',
    );
    expect(profileOptions.method).toBe('PATCH');
    expect(profileOptions.headers.Prefer).toBe('return=minimal');
    expect(JSON.parse(profileOptions.body)).toEqual({
      must_change_password: false,
    });

    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'auth',
      action: 'auth.password_reset',
      summary: 'Password reset',
      schoolId: 'school-1',
      actorRole: 'student',
      actorId: 'user-1',
    });
  });

  it('redirects dashboard accounts to their dashboard', async () => {
    mocks.getSession.mockResolvedValue({
      user: {
        id: 'admin-1',
        email: 'school@example.com',
        role: 'school',
        schoolId: 'school-1',
        mustChangePassword: true,
      },
      redirectTo: '/change-password',
    });
    fetchMock
      .mockResolvedValueOnce(new Response('{}', {
        status: 200,
      }))
      .mockResolvedValueOnce(new Response(null, {
        status: 204,
      }));
    const response = await POST(resetRequest({
      newPassword: 'a-new-long-password',
    }));
    const body = (await response.json()) as {
      redirectTo: string;
    };

    expect(response.status).toBe(200);
    expect(body.redirectTo).toBe('/admin/school');
  });

  it('reports when the profile flag could not be cleared', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('{}', {
        status: 200,
      }))
      .mockResolvedValueOnce(new Response('{}', {
        status: 500,
      }));
    const response = await POST(resetRequest({
      newPassword: 'a-new-long-password',
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(502);
    expect(body.error.code).toBe('PASSWORD_RESET_INCOMPLETE');
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('stops when the password update fails', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 500,
    }));
    const response = await POST(resetRequest({
      newPassword: 'a-new-long-password',
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(502);
    expect(body.error.code).toBe('PASSWORD_RESET_FAILED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('reports when the password service is unreachable', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));
    const response = await POST(resetRequest({
      newPassword: 'a-new-long-password',
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(503);
    expect(body.error.code).toBe('PASSWORD_SERVICE_UNAVAILABLE');
  });
});
