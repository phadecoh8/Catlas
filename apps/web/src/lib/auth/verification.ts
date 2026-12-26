type AuthErrorLike = {
  code?: string;
  message?: string;
  status?: number;
} | null;

const MIN_CODE_LENGTH = 6;
const MAX_CODE_LENGTH = 10;

export function normalizeCode(value: string): string {
  return value.replace(/\D/g, '').slice(0, MAX_CODE_LENGTH);
}

export function isVerificationCode(value: string): boolean {
  const trimmed = value.trim();

  if (
    trimmed.length < MIN_CODE_LENGTH
    || trimmed.length > MAX_CODE_LENGTH
  ) {
    return false;
  }

  return /^[0-9]+$/.test(trimmed);
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function maskEmail(value: string): string {
  const trimmed = value.trim();
  const separatorIndex = trimmed.lastIndexOf('@');

  if (separatorIndex <= 0 || separatorIndex === trimmed.length - 1) {
    return 'your email';
  }

  const localPart = trimmed.slice(0, separatorIndex);
  const domain = trimmed.slice(separatorIndex + 1);
  const visiblePart = localPart.slice(0, 3);

  return `${visiblePart}\u2022\u2022\u2022@${domain}`;
}

export function getVerifyErrorMessage(error: AuthErrorLike): string {
  const code = error?.code?.toLowerCase() ?? '';
  const message = error?.message?.toLowerCase() ?? '';

  if (error?.status === 429 || code.includes('rate_limit')) {
    return 'Too many attempts. Wait a little and try again.';
  }

  if (
    code === 'otp_expired'
    || message.includes('expired')
    || message.includes('invalid')
  ) {
    return 'That code is invalid or has expired. Send a new code and try again.';
  }

  return 'We could not verify that code. Check it and try again.';
}

export function getResendErrorMessage(error: AuthErrorLike): string {
  const code = error?.code?.toLowerCase() ?? '';

  if (error?.status === 429 || code.includes('rate_limit')) {
    return 'Please wait a moment before requesting another code.';
  }

  if (code === 'email_address_invalid') {
    return 'Enter the email address you signed up with.';
  }

  return 'We could not send a new code right now. Try again shortly.';
}
