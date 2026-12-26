'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import Link from 'next/link';
import {
  useState, type FormEvent,
} from 'react';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  EmailField,
  PasswordField,
} from '@/components/auth/password-fields';
import {
  endClientSession,
  getClientSession,
  signInWithPassword,
} from '@/lib/auth/client';
import {
  isAdminRole,
} from '@/lib/auth/types';
import {
  recordImportantActivity,
} from '@/lib/site-activity';

function signInErrorMessage(
  reason: 'email_not_confirmed' | 'rate_limited' | 'unknown',
): string {
  if (reason === 'rate_limited') {
    return 'Too many attempts. Wait a little and try again.';
  }

  if (reason === 'email_not_confirmed') {
    return 'Verify your email address before signing in.';
  }

  return 'The email or password is incorrect.';
}

export function AdminLoginForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isStudentAccount, setIsStudentAccount] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage('');
    setIsStudentAccount(false);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '');
    const password = String(formData.get('password') ?? '');

    try {
      const signedIn = await signInWithPassword(email, password);

      if (!signedIn.ok) {
        setErrorMessage(signInErrorMessage(signedIn.reason));
        return;
      }

      const session = await getClientSession();

      if (!session) {
        await endClientSession();
        setErrorMessage(
          'Sign-in could not be completed. Please try again.',
        );
        return;
      }

      if (session.user.role === 'student') {
        await endClientSession();
        setIsStudentAccount(true);
        setErrorMessage(
          'Student accounts cannot sign in here. Use the student login page.',
        );
        return;
      }

      if (!isAdminRole(session.user.role)) {
        await endClientSession();
        setErrorMessage(
          'This account does not have dashboard access.',
        );
        return;
      }

      recordImportantActivity(
        'AUTH',
        `Admin sign-in succeeded - role=${session.user.role}`,
      );
      window.location.assign(session.redirectTo);
    } catch {
      setErrorMessage(
        'Admin sign-in is temporarily unavailable. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="admin-login-page">
      <section
        aria-labelledby="admin-login-heading"
        className="admin-login-card"
      >
        <a aria-label="Catlas home" className="admin-login-brand" href="/">
          <CatlasLogo className="admin-login-logo" />
          <span>Catlas</span>
        </a>

        <p className="admin-login-eyebrow">ADMINISTRATION</p>
        <h1 id="admin-login-heading">Welcome back</h1>
        <p className="admin-login-description">
          Sign in with your assigned admin email and password.
        </p>

        <ValidatedForm className="admin-login-form" onSubmit={handleSubmit}>
          <EmailField
            autoComplete="username"
            autoFocus
            id="admin-email"
            label="Email"
            name="email"
            required
          />

          <PasswordField
            autoComplete="current-password"
            id="admin-password"
            label="Password"
            name="password"
            required
          />

          <p className="text-right text-sm">
            <Link
              className="font-semibold text-[var(--color-primary)]"
              href="/forgot-password"
            >
              Forgot password?
            </Link>
          </p>

          {errorMessage ? (
            <p className="admin-login-error" role="alert">
              {errorMessage}
              {isStudentAccount ? (
                <>
                  {' '}
                  <Link href="/login">Go to student login</Link>
                </>
              ) : null}
            </p>
          ) : null}

          <button
            className="admin-login-submit"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </ValidatedForm>
      </section>
    </main>
  );
}
