// @vitest-environment node
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    createClient: vi.fn(),
    getSupabaseConfig: vi.fn(),
    readProfile: vi.fn(),
  };
});

vi.mock('@/lib/supabase/config', () => {
  return {
    getSupabaseConfig: mocks.getSupabaseConfig,
  };
});

vi.mock('@/lib/supabase/server', () => {
  return {
    createClient: mocks.createClient,
  };
});

vi.mock('@/lib/auth/profile', () => {
  return {
    readProfile: mocks.readProfile,
  };
});

import {
  AuthSessionMissingError,
} from '@supabase/supabase-js';
import {
  getSession,
} from '@/lib/auth/session';

describe('auth session lookup', () => {
  beforeEach(() => {
    mocks.createClient.mockReset();
    mocks.getSupabaseConfig.mockReset();
    mocks.readProfile.mockReset();
    mocks.getSupabaseConfig.mockReturnValue({
      key: 'test-key',
      url: 'https://example.supabase.co',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns null for no configured Supabase project', async () => {
    mocks.getSupabaseConfig.mockReturnValue(null);

    await expect(getSession()).resolves.toBeNull();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('returns null silently when the auth session is missing', async () => {
    const consoleError = vi.spyOn(console, 'error')
      .mockImplementation(() => {});

    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: null,
          },
          error: new AuthSessionMissingError(),
        }),
      },
    });

    await expect(getSession()).resolves.toBeNull();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('returns null silently when no user is returned', async () => {
    const consoleError = vi.spyOn(console, 'error')
      .mockImplementation(() => {});

    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: null,
          },
          error: null,
        }),
      },
    });

    await expect(getSession()).resolves.toBeNull();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('logs only safe metadata for unexpected auth errors', async () => {
    const consoleError = vi.spyOn(console, 'error')
      .mockImplementation(() => {});
    const authError = {
      code: 'unexpected_failure',
      message: 'secret message with personal details',
      name: 'AuthError',
      status: 500,
    };

    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: null,
          },
          error: authError,
        }),
      },
    });

    await expect(getSession()).resolves.toBeNull();
    expect(consoleError).toHaveBeenCalledWith(
      'Supabase session user lookup failed',
      {
        code: 'unexpected_failure',
        name: 'AuthError',
        status: 500,
      },
    );
  });
});
