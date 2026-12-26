'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import Link from 'next/link';
import {
  useRouter,
} from 'next/navigation';
import {
  useState,
  type FormEvent,
} from 'react';
import {
  Building2,
} from 'lucide-react';
import {
  AuthShell,
} from '@/components/auth/auth-shell';
import {
  AuthSelectField,
} from '@/components/auth/auth-select-field';
import {
  AuthSubmitButton,
} from '@/components/auth/auth-submit-button';
import {
  EmailField,
  PasswordField,
} from '@/components/auth/password-fields';
import {
  GuestButton,
} from '@/components/auth/guest-button';
import {
  authErrorClass,
  authFormClass,
  authInlineLinkClass,
  authNoteClass,
} from '@/components/auth/auth-field-styles';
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
          router.push(
            `/verify-email?email=${encodeURIComponent(email.trim())}`,
          );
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
    <AuthShell
      activeTab="login"
      description="Select your school and use your student details to continue."
      eyebrow="WELCOME BACK"
      title="Find your way back in."
      titleId="login-heading"
    >
      <ValidatedForm
        className={authFormClass}
        onSubmit={handleSubmit}
      >
        <AuthSelectField
          autoComplete="organization"
          help={schoolsStatus === 'error' ? schoolsError : undefined}
          icon={(
            <Building2
              aria-hidden="true"
              className="size-lg"
            />
          )}
          id="login-school"
          label="School"
          onChange={(event) => setSchoolId(event.target.value)}
          value={schoolId}
        >
          <option value="">
            {schoolsStatus === 'loading'
              ? 'Loading schools...'
              : 'Select your university'}
          </option>
          {schools.map((school) => {
            return (
              <option
                key={school.id}
                value={school.id}
              >
                {school.name}
              </option>
            );
          })}
        </AuthSelectField>

        <EmailField
          autoComplete="email"
          id="login-email"
          label="Email address"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          required
          value={email}
          variant="auth"
        />

        <PasswordField
          autoComplete="current-password"
          id="login-password"
          label="Password"
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Enter your password"
          required
          value={password}
          variant="auth"
        />

        <p className="-mt-xs text-right text-xs">
          <Link
            className={authInlineLinkClass}
            href="/forgot-password"
          >
            Forgot password?
          </Link>
        </p>

        {error ? (
          <p
            className={authErrorClass}
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <AuthSubmitButton disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Continue to Catlas'}
        </AuthSubmitButton>
      </ValidatedForm>

      <GuestButton schoolId={schoolId} />

      <p className={authNoteClass}>
        Need an account?{' '}
        <Link
          className={authInlineLinkClass}
          href="/signup"
        >
          Create one
        </Link>
      </p>
    </AuthShell>
  );
}
