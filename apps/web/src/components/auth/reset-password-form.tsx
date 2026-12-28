'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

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
  KeyRound,
} from 'lucide-react';
import {
  AuthShell,
} from '@/components/auth/auth-shell';
import {
  AuthSubmitButton,
} from '@/components/auth/auth-submit-button';
import {
  EmailField,
  PasswordField,
} from '@/components/auth/password-fields';
import {
  authErrorClass,
  authFieldHelpClass,
  authFieldIconClass,
  authFieldLabelClass,
  authFieldWrapperClass,
  authFormClass,
  authInlineLinkClass,
  authInputClass,
  authNoteClass,
} from '@/components/auth/auth-field-styles';
import {
  verifyPasswordResetCode,
  verifyPasswordResetToken,
} from '@/lib/auth/client';
import {
  isPasswordValid,
  PASSWORD_POLICY_MESSAGE,
} from '@/lib/auth/password-policy';
import {
  isVerificationCode,
  isValidEmail,
  normalizeCode,
} from '@/lib/auth/verification';
import {
  recordImportantActivity,
} from '@/lib/site-activity';

type ResetPasswordFormProps = {
  initialEmail: string;
  initialCode: string;
  initialTokenHash?: string;
};

type Stage = 'verify' | 'verifying' | 'reset';
type ResetPasswordResponse = {
  error?: {
    message?: string;
  };
  message?: string;
  redirectTo?: string;
};

export function ResetPasswordForm({
  initialEmail,
  initialCode,
  initialTokenHash = '',
}: ResetPasswordFormProps) {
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
    shouldAutoVerify ? 'verifying' : 'verify',
  );
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const verify = useCallback(async (
    emailToVerify: string,
    codeToVerify: string,
  ) => {
    const normalizedEmail = emailToVerify.trim();
    const normalizedCode = normalizeCode(codeToVerify);

    setError('');

    if (!isValidEmail(normalizedEmail)) {
      setStage('verify');
      setError('Enter the email address you requested the reset for.');
      return;
    }

    if (!isVerificationCode(normalizedCode)) {
      setStage('verify');
      setError('Enter the reset code from your email.');
      return;
    }

    setIsSubmitting(true);
    setStage('verifying');

    try {
      const result = await verifyPasswordResetCode(
        normalizedEmail,
        normalizedCode,
      );

      if (!result.ok) {
        setStage('verify');
        setError(result.message);
        return;
      }

      setEmail(normalizedEmail);
      setCode(normalizedCode);
      setStage('reset');
    } catch {
      setStage('verify');
      setError('Verification is unavailable right now. Try again shortly.');
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const verifyWithTokenHash = useCallback(async (hash: string) => {
    setError('');
    setIsSubmitting(true);
    setStage('verifying');

    try {
      const result = await verifyPasswordResetToken(hash);

      if (!result.ok) {
        setTokenHash('');
        setStage('verify');
        setError(result.message);
        return;
      }

      setTokenHash('');
      setStage('reset');
    } catch {
      setTokenHash('');
      setStage('verify');
      setError('Verification is unavailable right now. Try again shortly.');
    } finally {
      setIsSubmitting(false);
    }
  }, []);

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

  async function handleVerifySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await verify(email, code);
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const newPassword = String(formData.get('newPassword') ?? '');
    const confirmPassword = String(formData.get('confirmPassword') ?? '');

    setError('');

    if (!isPasswordValid(newPassword)) {
      setError(PASSWORD_POLICY_MESSAGE);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }

    setIsUpdating(true);

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          newPassword,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as ResetPasswordResponse | null;

      if (!response.ok) {
        setError(
          result?.error?.message
          ?? 'We could not update your password. Please try again later.',
        );
        return;
      }

      recordImportantActivity('AUTH', 'Password reset succeeded');
      router.replace(result?.redirectTo || '/home');
      router.refresh();
    } catch {
      setError(
        'Password reset is unavailable right now. Try again shortly.',
      );
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <AuthShell
      description={
        stage === 'reset'
          ? (
            <>
              Enter a new password that follows the 6 to 8 character rule,
              including an uppercase letter, a number, and one of # $ % & * !
              {email ? (
                <>
                  {' '}for{' '}
                  <strong className="font-semibold text-auth-text">
                    {email}
                  </strong>
                </>
              ) : null}
              .
            </>
          )
          : stage === 'verifying'
            ? (
              <span role="status">
                Verifying your reset code. Hang on a moment.
              </span>
            )
            : 'Enter your email address and the reset code we sent you. Opening the link in the email fills in the code automatically.'
      }
      eyebrow="ACCOUNT SECURITY"
      title={
        stage === 'reset'
          ? 'Choose a new password'
          : 'Reset your password'
      }
      titleId="reset-password-heading"
    >
      {stage === 'verify' ? (
        <ValidatedForm
          className={authFormClass}
          onSubmit={handleVerifySubmit}
        >
          <EmailField
            autoComplete="email"
            id="reset-email"
            label="Email address"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
            value={email}
            variant="auth"
          />
          <div className={authFieldWrapperClass}>
            <label
              className={authFieldLabelClass}
              htmlFor="reset-code"
            >
              Reset code
            </label>
            <div className="relative">
              <KeyRound
                aria-hidden="true"
                className={authFieldIconClass}
              />
              <input
                autoComplete="one-time-code"
                className={authInputClass}
                id="reset-code"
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
            </div>
            <span className={authFieldHelpClass}>
              6 to 10 digits from your password reset email.
            </span>
          </div>
          {error ? (
            <p
              className={authErrorClass}
              role="alert"
            >
              {error}
            </p>
          ) : null}
          <AuthSubmitButton disabled={isSubmitting}>
            {isSubmitting ? 'Verifying...' : 'Verify code'}
          </AuthSubmitButton>
        </ValidatedForm>
      ) : null}

      {stage === 'reset' ? (
        <ValidatedForm
          className={authFormClass}
          onSubmit={handlePasswordSubmit}
        >
          <PasswordField
            autoComplete="new-password"
            id="reset-new-password"
            label="New password"
            maxLength={8}
            minLength={6}
            name="newPassword"
            pattern="(?=.*[A-Z])(?=.*[0-9])(?=.*[#$%&*!]).{6,8}"
            placeholder="6 to 8 characters"
            required
            variant="auth"
          />
          <PasswordField
            autoComplete="new-password"
            id="reset-confirm-password"
            label="Confirm new password"
            maxLength={8}
            minLength={6}
            name="confirmPassword"
            pattern="(?=.*[A-Z])(?=.*[0-9])(?=.*[#$%&*!]).{6,8}"
            placeholder="Confirm your password"
            required
            variant="auth"
          />
          {error ? (
            <p
              className={authErrorClass}
              role="alert"
            >
              {error}
            </p>
          ) : null}
          <AuthSubmitButton disabled={isUpdating}>
            {isUpdating ? 'Updating...' : 'Update password'}
          </AuthSubmitButton>
        </ValidatedForm>
      ) : null}

      <p className={authNoteClass}>
        {stage === 'reset' ? (
          <Link
            className={authInlineLinkClass}
            href="/login"
          >
            Back to sign in
          </Link>
        ) : (
          <>
            Need a new code?{' '}
            <Link
              className={authInlineLinkClass}
              href="/forgot-password"
            >
              Request another
            </Link>
          </>
        )}
      </p>
    </AuthShell>
  );
}
