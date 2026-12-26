'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import Link from 'next/link';
import {
  ArrowLeft,
  KeyRound,
  UserRound,
} from 'lucide-react';
import {
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  AuthSubmitButton,
} from '@/components/auth/auth-submit-button';
import {
  authErrorClass,
  authFormClass,
  authFieldIconClass,
  authFieldLabelClass,
  authInputClass,
  authFieldWrapperClass,
  authSuccessClass,
} from '@/components/auth/auth-field-styles';
import {
  ThemeToggle,
} from '@/components/layout/theme-toggle';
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

  return (
    <main className="relative flex min-h-svh items-center justify-center bg-auth-bg px-2xl py-16 text-auth-text">
      <Link
        className="absolute left-2xl top-2xl inline-flex items-center gap-xs text-xs text-auth-muted transition hover:text-auth-text"
        href="/login"
      >
        <ArrowLeft
          aria-hidden="true"
          className="size-md"
        />
        Back to login
      </Link>
      <div className="absolute right-2xl top-2xl auth-theme-toggle">
        <ThemeToggle />
      </div>

      <section
        aria-labelledby="forgot-password-heading"
        className="w-full max-w-[25.625rem]"
      >
        <div className="mb-xl flex justify-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-auth-raised">
            <KeyRound
              aria-hidden="true"
              className="size-6 text-auth-blue"
              strokeWidth={1.8}
            />
          </span>
        </div>
        <p className="text-center text-tiny font-bold uppercase tracking-caps text-auth-blue">
          Reset password
        </p>
        <h1
          className="mt-sm text-center text-3xl font-semibold leading-tight tracking-tight text-auth-text"
          id="forgot-password-heading"
        >
          Forgot your password?
        </h1>
        <p className="mx-auto mt-md max-w-[26rem] text-center text-xs leading-relaxed text-auth-muted">
          Enter the email address connected to your Catlas account and weâ€™ll
          send you a secure reset link.
        </p>

        <ValidatedForm
          className={`${authFormClass} mt-2xl`}
          onSubmit={handleSubmit}
        >
          <div className={authFieldWrapperClass}>
            <label
              className={authFieldLabelClass}
              htmlFor="forgot-password-email"
            >
              Email address
            </label>
            <div className="relative">
              <UserRound
                aria-hidden="true"
                className={authFieldIconClass}
              />
              <input
                autoComplete="email"
                className={authInputClass}
                id="forgot-password-email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
            </div>
          </div>
          {error ? (
            <p
              className={authErrorClass}
              role="alert"
            >
              {error}
            </p>
          ) : null}
          {notice ? (
            <p
              className={authSuccessClass}
              role="status"
            >
              {notice}
            </p>
          ) : null}
          <AuthSubmitButton disabled={isSubmitting || cooldown > 0}>
            {isSubmitting ? 'Sending...' : cooldown > 0
              ? `Try again in ${cooldown}s`
              : 'Send reset link'}
          </AuthSubmitButton>
        </ValidatedForm>
        {notice ? (
          <p className="mt-md text-center text-xs leading-relaxed text-auth-muted">
            <Link
              className="font-semibold text-auth-blue transition hover:text-auth-blue-hover"
              href={
                `/reset-password?email=${encodeURIComponent(email.trim())}`
              }
            >
              Enter reset code
            </Link>
          </p>
        ) : null}
      </section>
    </main>
  );
}
