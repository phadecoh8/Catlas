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
  DELETE,
} from '@/app/api/auth/account/route';

const fetchMock = vi.fn();

function deleteRequest(body: unknown) {
  return new Request('https://mycatlas.vercel.app/api/auth/account', {
    method: 'DELETE',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

const validBody = {
  confirmation: 'delete account',
  confirmed: true,
};

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue({
    user: {
      id: 'user-123',
      email: 'student@example.com',
    },
    redirectTo: '/home',
  });
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response('{}', {
    status: 200,
  }));
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('delete account route', () => {
  it('requires a signed-in session', async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await DELETE(deleteRequest(validBody));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires the typed confirmation phrase and checklist flag', async () => {
    const wrongPhrase = await DELETE(deleteRequest({
      confirmation: 'delete',
      confirmed: true,
    }));
    const unchecked = await DELETE(deleteRequest({
      confirmation: 'delete account',
      confirmed: false,
    }));

    expect(wrongPhrase.status).toBe(400);
    expect(unchecked.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('deletes the Supabase Auth user without checking a password', async () => {
    const response = await DELETE(deleteRequest(validBody));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      message: 'Account deleted.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [deleteUrl, deleteOptions] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];

    expect(deleteUrl).toBe(
      'https://catlas.supabase.co/auth/v1/admin/users/user-123',
    );
    expect(deleteOptions.method).toBe('DELETE');
    expect(deleteOptions.headers).toEqual({
      apikey: 'sb_secret_test',
      Authorization: 'Bearer sb_secret_test',
    });
  });

  it('fails clearly when Supabase rejects the admin deletion', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 401,
    }));
    const response = await DELETE(deleteRequest(validBody));

    expect(response.status).toBe(502);
  });

  it('reports missing server configuration', async () => {
    delete process.env.SUPABASE_SECRET_KEY;
    const response = await DELETE(deleteRequest(validBody));

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
