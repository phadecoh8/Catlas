'use client';

import Link from 'next/link';
import {
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  EmailField,
} from '@/components/auth/password-fields';
import {
  requestPasswordReset,
} from '@/lib/auth/client';
import {
  isValidEmail,
} from '@/lib/auth/verification';

const COOLDOWN_SECONDS = 60;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setCooldown((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedEmail = email.trim();

    setError('');
    setNotice('');

    if (!isValidEmail(normalizedEmail)) {
      setError('Enter the email address for your account.');
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await requestPasswordReset(normalizedEmail);

      if (!result.ok) {
        if (result.reason === 'rate_limited') {
          setError('Too many attempts. Wait a little and try again.');
          setCooldown(COOLDOWN_SECONDS);
          return;
        }

        setError(
          'Password reset is unavailable right now. Check your connection '
          + 'and try again.',
        );
        return;
      }

      setNotice(
        'If an account exists for that email, we sent a reset code. Check '
        + 'your inbox and follow the link or enter the code.',
      );
      setCooldown(COOLDOWN_SECONDS);
    } catch {
      setError(
        'Password reset is unavailable right now. Check your connection '
        + 'and try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const buttonLabel = isSubmitting
    ? 'Sending...'
    : cooldown > 0
      ? `Try again in ${cooldown}s`
      : 'Send reset code';

  return (
    <main className="admin-login-page">
      <section
        aria-labelledby="forgot-password-heading"
        className="admin-login-card auth-card"
      >
        <Link aria-label="Catlas home" className="admin-login-brand" href="/">
          <CatlasLogo className="admin-login-logo" />
          <span>Catlas</span>
        </Link>
        <p className="admin-login-eyebrow">ACCOUNT SECURITY</p>
        <h1 id="forgot-password-heading">Forgot password?</h1>
        <p className="admin-login-description">
          Enter your email address and we will send a reset code. Opening the
          link in the email fills in the code automatically.
        </p>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <EmailField
            autoComplete="email"
            id="forgot-password-email"
            label="Email address"
            onChange={(event) => setEmail(event.target.value)}
            required
            value={email}
          />
          {error ? (
            <p className="admin-login-error" role="alert">{error}</p>
          ) : null}
          {notice ? (
            <p className="auth-success-note" role="status">{notice}</p>
          ) : null}
          <button
            className="admin-login-submit"
            disabled={isSubmitting || cooldown > 0}
            type="submit"
          >
            {buttonLabel}
          </button>
        </form>
        {notice ? (
          <p className="auth-form-note">
            <Link
              href={
                `/reset-password?email=${encodeURIComponent(email.trim())}`
              }
            >
              Enter reset code
            </Link>
          </p>
        ) : null}
        <p className="auth-form-note">
          Remembered your password? <Link href="/login">Student sign in</Link>
          {' or '}
          <Link href="/meh/login">admin sign in</Link>
        </p>
      </section>
    </main>
  );
}
