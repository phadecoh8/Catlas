import {
  describe, expect, it,
} from 'vitest';
import {
  getResendErrorMessage,
  getVerifyErrorMessage,
  isSixDigitCode,
  isValidEmail,
  normalizeCode,
} from '@/lib/auth/verification';

describe('verification helpers', () => {
  it('keeps only six digits from a pasted code', () => {
    expect(normalizeCode(' 12a-34 56 78')).toBe('123456');
    expect(isSixDigitCode('123456')).toBe(true);
    expect(isSixDigitCode('12345')).toBe(false);
    expect(isSixDigitCode('12a456')).toBe(false);
  });

  it('checks email addresses', () => {
    expect(isValidEmail('student@example.com')).toBe(true);
    expect(isValidEmail('student+test@example.com')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
  });

  it('explains an invalid or expired code', () => {
    expect(getVerifyErrorMessage({
      code: 'otp_expired',
      message: 'Token has expired or is invalid',
      status: 403,
    })).toContain('invalid or has expired');
  });

  it('explains verification rate limits', () => {
    expect(getVerifyErrorMessage({
      status: 429,
    })).toContain('Too many attempts');
    expect(getResendErrorMessage({
      status: 429,
    })).toContain('Please wait a moment');
  });

  it('falls back to a clear message for other errors', () => {
    expect(getVerifyErrorMessage(null)).toContain('could not verify');
    expect(getResendErrorMessage(null)).toContain('could not send');
  });
});
