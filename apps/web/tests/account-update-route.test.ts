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
    destroyAvatarAsset: vi.fn(),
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

vi.mock('@/lib/cloudinary/server', () => {
  return {
    destroyAvatarAsset: mocks.destroyAvatarAsset,
  };
});

import {
  PATCH,
} from '@/app/api/auth/account/route';

const fetchMock = vi.fn();

const userId = 'user-123';
const schoolId = '11111111-1111-4111-8111-111111111111';
const oldPublicId = `catlas/avatars/${userId}/old-photo`;
const newPublicId = `catlas/avatars/${userId}/new-photo`;

function sessionFor(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: userId,
      email: 'student@example.com',
      role: 'student',
      schoolId,
      provider: 'supabase',
      mustChangePassword: false,
      ...overrides,
    },
    redirectTo: '/home',
  };
}

function patchRequest(body: unknown) {
  return new Request('https://mycatlas.vercel.app/api/auth/account', {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

function callBody(index: number): Record<string, unknown> {
  const [, init] = fetchMock.mock.calls[index] as [string, RequestInit];

  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(sessionFor());
  mocks.writeAuditEntry.mockReset();
  mocks.writeAuditEntry.mockResolvedValue(true);
  mocks.destroyAvatarAsset.mockReset();
  mocks.destroyAvatarAsset.mockResolvedValue(undefined);
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('account update route', () => {
  it('requires a signed-in Supabase session', async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await PATCH(patchRequest({
      firstName: 'Ada',
    }));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks updates while a password change is required', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      mustChangePassword: true,
    }));
    const response = await PATCH(patchRequest({
      firstName: 'Ada',
    }));

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects unknown fields and empty updates before querying', async () => {
    const unknown = await PATCH(patchRequest({
      firstName: 'Ada',
      role: 'school',
    }));
    const empty = await PATCH(patchRequest({
    }));

    expect(unknown.status).toBe(400);
    expect(empty.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects avatar public ids outside the user folder', async () => {
    const response = await PATCH(patchRequest({
      avatarUrl: 'https://res.cloudinary.com/catlas/image/upload/v1/a.jpg',
      avatarPublicId: 'catlas/avatars/other-user/a',
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('updates the account name without touching the avatar', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([
        {
          avatar_public_id: oldPublicId,
        },
      ]))
      .mockResolvedValueOnce(Response.json([
        {
          first_name: 'Ada',
          surname: 'Obi',
          avatar_url: null,
        },
      ]));
    const response = await PATCH(patchRequest({
      firstName: ' Ada ',
      surname: ' Obi ',
    }));
    const body = (await response.json()) as {
      profile: {
        firstName: string;
        surname: string;
        avatarUrl: string;
      };
    };

    expect(response.status).toBe(200);
    expect(body.profile).toEqual({
      firstName: 'Ada',
      surname: 'Obi',
      avatarUrl: '',
    });
    expect(callBody(1)).toEqual({
      first_name: 'Ada',
      surname: 'Obi',
    });
    expect(mocks.destroyAvatarAsset).not.toHaveBeenCalled();
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'student',
      actorId: userId,
      action: 'account.profile_updated',
      summary: 'Updated profile name',
    });
  });

  it('updates the avatar and removes the previous asset', async () => {
    const avatarUrl =
      'https://res.cloudinary.com/catlas/image/upload/v1/new-photo.jpg';

    fetchMock
      .mockResolvedValueOnce(Response.json([
        {
          avatar_public_id: oldPublicId,
        },
      ]))
      .mockResolvedValueOnce(Response.json([
        {
          first_name: 'Ada',
          surname: 'Obi',
          avatar_url: avatarUrl,
        },
      ]));
    const response = await PATCH(patchRequest({
      avatarUrl,
      avatarPublicId: newPublicId,
    }));

    expect(response.status).toBe(200);
    expect(callBody(1)).toEqual({
      avatar_url: avatarUrl,
      avatar_public_id: newPublicId,
    });
    expect(mocks.destroyAvatarAsset).toHaveBeenCalledWith(
      oldPublicId,
      userId,
    );
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'student',
      actorId: userId,
      action: 'account.photo_updated',
      summary: 'Updated profile photo',
    });
  });

  it('clears the avatar when both avatar fields are null', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([
        {
          avatar_public_id: oldPublicId,
        },
      ]))
      .mockResolvedValueOnce(Response.json([
        {
          first_name: 'Ada',
          surname: 'Obi',
          avatar_url: null,
        },
      ]));
    const response = await PATCH(patchRequest({
      avatarUrl: null,
      avatarPublicId: null,
    }));

    expect(response.status).toBe(200);
    expect(callBody(1)).toEqual({
      avatar_url: null,
      avatar_public_id: null,
    });
    expect(mocks.destroyAvatarAsset).toHaveBeenCalledWith(
      oldPublicId,
      userId,
    );
  });

  it('does not delete the old avatar when the profile save fails', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([
        {
          avatar_public_id: oldPublicId,
        },
      ]))
      .mockResolvedValueOnce(Response.json({
        message: 'save failed',
      }, {
        status: 500,
      }));
    const response = await PATCH(patchRequest({
      avatarUrl: 'https://res.cloudinary.com/catlas/image/upload/a.jpg',
      avatarPublicId: newPublicId,
    }));

    expect(response.status).toBe(502);
    expect(mocks.destroyAvatarAsset).not.toHaveBeenCalled();
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });
});
