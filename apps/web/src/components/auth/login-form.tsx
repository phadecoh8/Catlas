'use client';

import Link from 'next/link';
import {
  useRouter,
} from 'next/navigation';
import {
  useState,
  type FormEvent,
} from 'react';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  EmailField,
  PasswordField,
} from '@/components/auth/password-fields';
import {
  GuestButton,
} from '@/components/auth/guest-button';
import {
  useSchoolOptions,
} from '@/hooks/use-school-options';
import {
  getClientSession,
  signInWithPassword,
} from '@/lib/auth/client';
import {
  recordImportantActivity,
} from '@/lib/site-activity';

function signInErrorMessage(
  reason: 'email_not_confirmed' | 'rate_limited' | 'unknown',
): string {
  if (reason === 'rate_limited') {
    return 'Too many attempts. Wait a little and try again.';
  }

  return 'Sign in failed. Check your email and password.';
}

export function LoginForm() {
  const router = useRouter();
  const {
    schools,
    status: schoolsStatus,
    error: schoolsError,
  } = useSchoolOptions();
  const [schoolId, setSchoolId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const result = await signInWithPassword(email, password);

      if (!result.ok) {
        if (result.reason === 'email_not_confirmed') {
          router.push(`/verify-email?email=${encodeURIComponent(email.trim())}`);
          return;
        }

        setError(signInErrorMessage(result.reason));
        return;
      }

      const session = await getClientSession();

      if (!session) {
        setError(
          'We could not open your account session. Try signing in again.',
        );
        return;
      }

      recordImportantActivity('AUTH', 'Student sign-in succeeded');
      router.replace(session.redirectTo || '/home');
      router.refresh();
    } catch {
      setError('Sign in is unavailable right now. Try again shortly.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="admin-login-page">
      <section
        aria-labelledby="login-heading"
        className="admin-login-card auth-card"
      >
        <Link aria-label="Catlas home" className="admin-login-brand" href="/">
          <CatlasLogo className="admin-login-logo" />
          <span>Catlas</span>
        </Link>
        <p className="admin-login-eyebrow">STUDENT ACCOUNT</p>
        <h1 id="login-heading">Welcome back</h1>
        <p className="admin-login-description">
          Sign in to find your way around campus.
        </p>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label className="admin-login-field" htmlFor="login-school">
            School
            <select
              autoComplete="organization"
              id="login-school"
              onChange={(event) => setSchoolId(event.target.value)}
              value={schoolId}
            >
              <option value="">
                {schoolsStatus === 'loading'
                  ? 'Loading schools...'
                  : 'Choose your school'}
              </option>
              {schools.map((school) => {
                return (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                );
              })}
            </select>
            {schoolsStatus === 'error' ? (
              <span className="auth-field-help">{schoolsError}</span>
            ) : null}
          </label>
          <EmailField
            autoComplete="email"
            id="login-email"
            label="Email address"
            onChange={(event) => setEmail(event.target.value)}
            required
            value={email}
          />
          <PasswordField
            autoComplete="current-password"
            id="login-password"
            label="Password"
            onChange={(event) => setPassword(event.target.value)}
            required
            value={password}
          />
          {error ? (
            <p className="admin-login-error" role="alert">{error}</p>
          ) : null}
          <button
            className="admin-login-submit"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <p className="auth-field-row">
          <Link href="/forgot-password">Forgot password?</Link>
        </p>
        <GuestButton schoolId={schoolId} />
        <p className="auth-form-note">
          Need an account? <Link href="/signup">Create one</Link>
        </p>
        <Link className="admin-login-back" href="/meh/login">
          Admin sign in
        </Link>
      </section>
    </main>
  );
}
