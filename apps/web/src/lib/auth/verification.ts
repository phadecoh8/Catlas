type AuthErrorLike = {
  code?: string;
  message?: string;
  status?: number;
} | null;

export function normalizeCode(value: string): string {
  return value.replace(/\D/g, '').slice(0, 6);
}

export function isSixDigitCode(value: string): boolean {
  return /^[0-9]{6}$/.test(value.trim());
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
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
