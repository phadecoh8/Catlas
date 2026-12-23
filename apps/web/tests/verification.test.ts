import {
  describe, expect, it,
} from 'vitest';
import {
  getResendErrorMessage,
  getVerifyErrorMessage,
  isVerificationCode,
  isValidEmail,
  normalizeCode,
} from '@/lib/auth/verification';

describe('verification helpers', () => {
  it('keeps only digits from a pasted code up to ten digits', () => {
    expect(normalizeCode(' 12a-34 56 78 90 12')).toBe('1234567890');
    expect(isVerificationCode('123456')).toBe(true);
    expect(isVerificationCode('12345678')).toBe(true);
    expect(isVerificationCode('12345')).toBe(false);
    expect(isVerificationCode('12a456')).toBe(false);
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
