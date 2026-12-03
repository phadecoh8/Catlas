'use client';

import {
  useState, type FormEvent,
} from 'react';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  getClientSession, signInWithPassword,
} from '@/lib/auth/client';
import {
  completeMfa, startMfa, type MfaStep,
} from '@/lib/auth/mfa-client';
import {
  requiresMfa,
} from '@/lib/auth/mfa';
import {
  recordImportantActivity,
} from '@/lib/site-activity';

export function AdminLoginForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mfaStep, setMfaStep] = useState<MfaStep | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [pendingRedirect, setPendingRedirect] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  function finishSignIn(redirectTo: string, role: string) {
    recordImportantActivity(
      'AUTH',
      role ? `Admin sign-in succeeded · role=${role}` : 'Admin sign-in succeeded',
    );
    window.location.assign(redirectTo);
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '');
    const password = String(formData.get('password') ?? '');
    const signedIn = await signInWithPassword(email, password);

    if (!signedIn) {
      setErrorMessage('The email or password is incorrect.');
      return;
    }

    const session = await getClientSession();

    if (!session) {
      setErrorMessage('Sign-in could not be completed. Please try again.');
      return;
    }

    if (
      session.user.mustChangePassword
      || session.user.mfaVerified
      || !requiresMfa(session.user.role)
    ) {
      finishSignIn(session.redirectTo, session.user.role);
      return;
    }

    const step = await startMfa();

    if (!step) {
      setErrorMessage('Two-factor authentication is not available.');
      return;
    }

    setMfaStep(step);
  }

  async function handleCodeSubmit(event: FormEvent<HTMLFormElement>) {
    if (!mfaStep) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    const code = String(formData.get('code') ?? '');
    const codes = await completeMfa(mfaStep, code);
    const session = await getClientSession();

    if (!session) {
      setErrorMessage('Sign-in could not be completed. Please try again.');
      return;
    }

    if (codes.length > 0) {
      setRecoveryCodes(codes);
      setPendingRedirect(session.redirectTo);
      setMfaStep(null);
      return;
    }

    finishSignIn(session.redirectTo, session.user.role);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      if (mfaStep) {
        await handleCodeSubmit(event);
      } else {
        await handlePasswordSubmit(event);
      }
    } catch {
      setErrorMessage('Admin sign-in is temporarily unavailable. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function resetForm() {
    setMfaStep(null);
    setErrorMessage('');
  }

  if (recoveryCodes.length > 0 && pendingRedirect) {
    return (
      <main className="admin-login-page">
        <section
          aria-labelledby="recovery-heading"
          className="admin-login-card"
        >
          <p className="admin-login-eyebrow">ADMINISTRATION</p>
          <h1 id="recovery-heading">Save your recovery codes</h1>
          <p className="admin-login-description">
            Store these codes safely. Each one works once if you lose your
            phone.
          </p>
          <ul className="admin-login-recovery-codes">
            {recoveryCodes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
          <button
            className="admin-login-submit"
            onClick={() => window.location.assign(pendingRedirect)}
            type="button"
          >
            I have saved these codes
          </button>
        </section>
      </main>
    );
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
        <h1 id="admin-login-heading">
          {mfaStep?.isEnrollment
            ? 'Set up two-factor authentication'
            : 'Welcome back'}
        </h1>
        <p className="admin-login-description">
          {mfaStep?.isEnrollment
            ? 'Scan the code with your authenticator app, then enter the code it shows.'
            : mfaStep
              ? 'Enter the code from your authenticator app or a recovery code.'
              : 'Sign in with your assigned admin email and password.'}
        </p>

        <form className="admin-login-form" onSubmit={handleSubmit}>
          {mfaStep ? (
            <>
              {mfaStep.qrCode && mfaStep.secret ? (
                <div className="admin-login-mfa-setup">
                  <img
                    alt="Authenticator app setup code"
                    src={mfaStep.qrCode}
                  />
                  <label
                    className="admin-login-field"
                    htmlFor="admin-secret"
                  >
                    <span>Can't scan the code</span>
                    <input
                      id="admin-secret"
                      readOnly
                      type="password"
                      value={mfaStep.secret}
                    />
                  </label>
                </div>
              ) : null}
              <label className="admin-login-field" htmlFor="admin-code">
                <span>Authenticator or recovery code</span>
                <input
                  autoComplete="one-time-code"
                  autoFocus
                  id="admin-code"
                  inputMode="numeric"
                  name="code"
                  required
                />
              </label>
            </>
          ) : (
            <>
              <label className="admin-login-field" htmlFor="admin-email">
                <span>Email</span>
                <input
                  autoComplete="username"
                  autoFocus
                  id="admin-email"
                  name="email"
                  required
                  type="email"
                />
              </label>

              <label className="admin-login-field" htmlFor="admin-password">
                <span>Password</span>
                <input
                  autoComplete="current-password"
                  id="admin-password"
                  name="password"
                  required
                  type="password"
                />
              </label>
            </>
          )}

          {errorMessage ? (
            <p className="admin-login-error" role="alert">
              {errorMessage}
            </p>
          ) : null}

          <button
            className="admin-login-submit"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting
              ? 'Signing in...'
              : mfaStep
                ? 'Verify and continue'
                : 'Sign in'}
          </button>
        </form>

        {mfaStep ? (
          <button
            className="admin-login-back"
            onClick={resetForm}
            type="button"
          >
            Back to email and password
          </button>
        ) : null}
      </section>
    </main>
  );
}
