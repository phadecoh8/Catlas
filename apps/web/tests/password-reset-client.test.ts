import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    resetPasswordForEmail: vi.fn(),
    verifyOtp: vi.fn(),
  };
});

vi.mock('@/lib/supabase/client', () => {
  return {
    createClient: () => {
      return {
        auth: {
          resetPasswordForEmail: mocks.resetPasswordForEmail,
          verifyOtp: mocks.verifyOtp,
        },
      };
    },
  };
});

import {
  requestPasswordReset,
  verifyEmailToken,
  verifyPasswordResetCode,
  verifyPasswordResetToken,
} from '@/lib/auth/client';

beforeEach(() => {
  mocks.resetPasswordForEmail.mockReset();
  mocks.verifyOtp.mockReset();
});

describe('password reset client helpers', () => {
  it('requests a reset email with the reset page redirect', async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({
      data: {
      },
      error: null,
    });

    const result = await requestPasswordReset('  student@example.com  ');

    expect(result).toEqual({
      ok: true,
    });
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith(
      'student@example.com',
      {
        redirectTo: `${window.location.origin}/reset-password`,
      },
    );
  });

  it('keeps the response generic for unknown account errors', async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({
      data: {
      },
      error: {
        code: 'user_not_found',
        status: 400,
        message: 'User not found',
      },
    });

    await expect(requestPasswordReset('missing@example.com'))
      .resolves.toEqual({
        ok: true,
      });
  });

  it('reports rate limiting separately', async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({
      data: {
      },
      error: {
        code: 'over_request_rate_limit',
        status: 429,
        message: 'Too many requests',
      },
    });

    await expect(requestPasswordReset('student@example.com'))
      .resolves.toEqual({
        ok: false,
        reason: 'rate_limited',
      });
  });

  it('reports when the network is unavailable', async () => {
    mocks.resetPasswordForEmail.mockRejectedValue(new Error('offline'));

    await expect(requestPasswordReset('student@example.com'))
      .resolves.toEqual({
        ok: false,
        reason: 'unavailable',
      });
  });

  it('reports Server errors instead of hiding them as success', async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({
      data: {
      },
      error: {
        code: 'unexpected_failure',
        status: 500,
        message: 'Email hook failed',
      },
    });

    await expect(requestPasswordReset('student@example.com'))
      .resolves.toEqual({
        ok: false,
        reason: 'unavailable',
      });
  });

  it('verifies email and recovery token hashes with Supabase', async () => {
    mocks.verifyOtp.mockResolvedValue({
      data: {
      },
      error: null,
    });

    await expect(verifyEmailToken(' signup_hash ')).resolves.toEqual({
      ok: true,
    });
    await expect(verifyPasswordResetToken(' recovery_hash '))
      .resolves.toEqual({
        ok: true,
      });
    expect(mocks.verifyOtp).toHaveBeenNthCalledWith(1, {
      token_hash: 'signup_hash',
      type: 'signup',
    });
    expect(mocks.verifyOtp).toHaveBeenNthCalledWith(2, {
      token_hash: 'recovery_hash',
      type: 'recovery',
    });
  });

  it('verifies recovery codes with normalized digits', async () => {
    mocks.verifyOtp.mockResolvedValue({
      data: {
      },
      error: null,
    });

    const result = await verifyPasswordResetCode(
      ' student@example.com ',
      '12-34-56',
    );

    expect(result).toEqual({
      ok: true,
    });
    expect(mocks.verifyOtp).toHaveBeenCalledWith({
      email: 'student@example.com',
      token: '123456',
      type: 'recovery',
    });
  });

  it('returns a clear verification error for expired codes', async () => {
    mocks.verifyOtp.mockResolvedValue({
      data: {
        user: null,
        session: null,
      },
      error: {
        code: 'otp_expired',
        status: 403,
        message: 'Token has expired or is invalid',
      },
    });

    const result = await verifyPasswordResetCode(
      'student@example.com',
      '123456',
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.message).toContain('invalid or has expired');
    }
  });
});
