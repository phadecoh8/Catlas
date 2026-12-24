'use client';

import Link from 'next/link';
import {
  useRouter,
} from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  getClientSession,
  verifyEmailToken,
} from '@/lib/auth/client';
import {
  getResendErrorMessage,
  getVerifyErrorMessage,
  isVerificationCode,
  isValidEmail,
  normalizeCode,
} from '@/lib/auth/verification';
import {
  createClient,
} from '@/lib/supabase/client';
import {
  EmailField,
} from '@/components/auth/password-fields';

type VerifyEmailFormProps = {
  initialEmail: string;
  initialCode: string;
  initialTokenHash?: string;
};

type Stage = 'form' | 'verifying' | 'verified';

const RESEND_COOLDOWN_SECONDS = 60;

export function VerifyEmailForm({
  initialEmail,
  initialCode,
  initialTokenHash = '',
}: VerifyEmailFormProps) {
  const router = useRouter();
  const autoStarted = useRef(false);
  const safeInitialEmail = initialEmail.trim();
  const safeInitialCode = isVerificationCode(initialCode)
    ? normalizeCode(initialCode)
    : '';
  const safeInitialTokenHash = initialTokenHash.trim();
  const shouldAutoVerify = Boolean(safeInitialTokenHash)
    || (Boolean(safeInitialEmail) && Boolean(safeInitialCode));
  const [email, setEmail] = useState(safeInitialEmail);
  const [code, setCode] = useState(safeInitialCode);
  const [tokenHash, setTokenHash] = useState(safeInitialTokenHash);
  const [stage, setStage] = useState<Stage>(
    shouldAutoVerify ? 'verifying' : 'form',
  );
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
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

  const verify = useCallback(async (
    emailToVerify: string,
    codeToVerify: string,
  ) => {
    const normalizedEmail = emailToVerify.trim();
    const normalizedCode = normalizeCode(codeToVerify);

    setError('');
    setNotice('');

    if (!isValidEmail(normalizedEmail)) {
      setStage('form');
      setError('Enter the email address you signed up with.');
      return;
    }

    if (!isVerificationCode(normalizedCode)) {
      setStage('form');
      setError('Enter the verification code from your email.');
      return;
    }

    setIsSubmitting(true);

    try {
      const {
        error: verifyError,
      } = await createClient().auth.verifyOtp({
        email: normalizedEmail,
        token: normalizedCode,
        type: 'signup',
      });

      if (verifyError) {
        setStage('form');
        setError(getVerifyErrorMessage(verifyError));
        return;
      }

      const session = await getClientSession();

      if (!session) {
        setStage('verified');
        return;
      }

      router.replace(session.redirectTo || '/home');
      router.refresh();
    } catch {
      setStage('form');
      setError('Verification is unavailable right now. Try again shortly.');
    } finally {
      setIsSubmitting(false);
    }
  }, [router]);

  const verifyWithTokenHash = useCallback(async (hash: string) => {
    setError('');
    setNotice('');
    setIsSubmitting(true);

    try {
      const result = await verifyEmailToken(hash);

      if (!result.ok) {
        setTokenHash('');
        setStage('form');
        setError(result.message);
        return;
      }

      const session = await getClientSession();

      if (!session) {
        setStage('verified');
        return;
      }

      router.replace(session.redirectTo || '/home');
      router.refresh();
    } catch {
      setTokenHash('');
      setStage('form');
      setError('Verification is unavailable right now. Try again shortly.');
    } finally {
      setIsSubmitting(false);
    }
  }, [router]);

  useEffect(() => {
    if (autoStarted.current || !shouldAutoVerify) {
      return;
    }

    autoStarted.current = true;

    if (tokenHash) {
      void verifyWithTokenHash(tokenHash);
      return;
    }

    void verify(safeInitialEmail, safeInitialCode);
  }, [
    safeInitialCode,
    safeInitialEmail,
    shouldAutoVerify,
    tokenHash,
    verify,
    verifyWithTokenHash,
  ]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await verify(email, code);
  }

  async function handleResend() {
    const normalizedEmail = email.trim();

    setError('');
    setNotice('');

    if (!isValidEmail(normalizedEmail)) {
      setError('Enter the email address you signed up with.');
      return;
    }

    setIsResending(true);

    try {
      const {
        error: resendError,
      } = await createClient().auth.resend({
        type: 'signup',
        email: normalizedEmail,
      });

      if (resendError) {
        setError(getResendErrorMessage(resendError));
        return;
      }

      setCooldown(RESEND_COOLDOWN_SECONDS);
      setNotice('We sent a new code. Check your inbox.');
    } catch {
      setError('We could not send a new code right now. Try again shortly.');
    } finally {
      setIsResending(false);
    }
  }

  const isBusy = isSubmitting || stage === 'verifying';
  const resendLabel = cooldown > 0
    ? `Send a new code in ${cooldown}s`
    : 'Send a new code';

  return (
    <main className="admin-login-page">
      <section
        aria-labelledby="verify-email-heading"
        className="admin-login-card auth-card"
      >
        <Link aria-label="Catlas home" className="admin-login-brand" href="/">
          <CatlasLogo className="admin-login-logo" />
          <span>Catlas</span>
        </Link>
        <p className="admin-login-eyebrow">EMAIL VERIFICATION</p>
        <h1 id="verify-email-heading">
          {stage === 'verified' ? 'Email verified' : 'Verify your email'}
        </h1>

        {stage === 'verified' ? (
          <>
            <p className="admin-login-description">
              Your email address is confirmed. Sign in to open your account.
            </p>
            <Link
              className="admin-login-submit auth-verify-link"
              href="/login"
            >
              Go to sign in
            </Link>
          </>
        ) : null}

        {stage === 'verifying' ? (
          <p
            className="admin-login-description"
            role="status"
          >
            Verifying your email. Hang on a moment.
          </p>
        ) : null}

        {stage === 'form' ? (
          <>
            <p className="admin-login-description">
              {email ? (
                <>
                  We sent a verification code to <strong>{email}</strong>.
                  Enter it below, or open the link in the email to verify
                  automatically.
                </>
              ) : (
                'Enter the email address you signed up with and the '
                + 'verification code we sent you.'
              )}
            </p>
            <form className="admin-login-form" onSubmit={handleSubmit}>
              <EmailField
                autoComplete="email"
                id="verify-email"
                label="Email address"
                onChange={(event) => setEmail(event.target.value)}
                required
                value={email}
              />
              <label className="admin-login-field" htmlFor="verify-code">
                Verification code
                <input
                  autoComplete="one-time-code"
                  className="auth-code-input"
                  id="verify-code"
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(event) => {
                    setCode(normalizeCode(event.target.value));
                  }}
                  pattern="[0-9]{6,10}"
                  placeholder="Code from email"
                  required
                  value={code}
                />
                <span className="auth-field-help">
                  6 to 10 digits from your verification email.
                </span>
              </label>
              {error ? (
                <p className="admin-login-error" role="alert">{error}</p>
              ) : null}
              {notice ? (
                <p className="auth-success-note" role="status">{notice}</p>
              ) : null}
              <button
                className="admin-login-submit"
                disabled={isBusy || isResending}
                type="submit"
              >
                {isSubmitting ? 'Verifying...' : 'Verify email'}
              </button>
              <div className="auth-resend-row">
                <span>Did not get the code?</span>
                <button
                  className="auth-text-button"
                  disabled={cooldown > 0 || isResending || isBusy}
                  onClick={handleResend}
                  type="button"
                >
                  {isResending ? 'Sending...' : resendLabel}
                </button>
              </div>
            </form>
          </>
        ) : null}

        <p className="auth-form-note">
          Already verified? <Link href="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
