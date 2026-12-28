'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import Link from 'next/link';
import {
  useRouter,
} from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CircleCheck,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  getClientSession,
  verifyEmailToken,
} from '@/lib/auth/client';
import {
  getResendErrorMessage,
  getVerifyErrorMessage,
  isVerificationCode,
  isValidEmail,
  maskEmail,
  normalizeCode,
} from '@/lib/auth/verification';
import {
  createClient,
} from '@/lib/supabase/client';
import {
  EmailField,
} from '@/components/auth/password-fields';
import {
  AuthSubmitButton,
} from '@/components/auth/auth-submit-button';
import {
  authErrorClass,
  authNoteClass,
  authSuccessClass,
  authTextButtonClass,
} from '@/components/auth/auth-field-styles';

type VerifyEmailFormProps = {
  initialEmail: string;
  initialCode: string;
  initialTokenHash?: string;
};

type Stage = 'form' | 'verifying' | 'verified';

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

function formatCooldown(totalSeconds: number): string {
  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  return `${
    String(minutes)
      .padStart(2, '0')
  }:${
    String(seconds)
      .padStart(2, '0')
  }`;
}

function initialDigits(code: string): string[] {
  const chars = code
    .replace(/\D/g, '')
    .slice(0, CODE_LENGTH)
    .split('');

  return Array.from({
    length: CODE_LENGTH,
  }, (_, index) => {
    return chars[index] ?? '';
  });
}

function copyDigits(
  current: readonly string[],
  startIndex: number,
  rawDigits: string,
): string[] {
  const next = [
    ...current,
  ];
  const digits = rawDigits.replace(/\D/g, '');
  let cursor = startIndex;

  for (const digit of digits) {
    if (cursor >= CODE_LENGTH) {
      break;
    }

    next[cursor] = digit;
    cursor += 1;
  }

  return next;
}

export function VerifyEmailForm({
  initialEmail,
  initialCode,
  initialTokenHash = '',
}: VerifyEmailFormProps) {
  const router = useRouter();
  const autoStarted = useRef(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const safeInitialEmail = initialEmail.trim();
  const safeInitialCode = isVerificationCode(initialCode)
    ? normalizeCode(initialCode)
    : '';
  const safeInitialTokenHash = initialTokenHash.trim();
  const shouldAutoVerify = Boolean(safeInitialTokenHash)
    || (Boolean(safeInitialEmail) && Boolean(safeInitialCode));
  const [email, setEmail] = useState(safeInitialEmail);
  const [digits, setDigits] = useState<string[]>(() => {
    return initialDigits(safeInitialCode);
  });
  const [stage, setStage] = useState<Stage>(
    shouldAutoVerify ? 'verifying' : 'form',
  );
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const showEmailField = safeInitialEmail.length === 0;

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setCooldown((current) => {
        return Math.max(0, current - 1);
      });
    }, 1000);

    return () => {
      window.clearTimeout(timer);
    };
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
      setError('Enter the 6-digit verification code from your email.');
      return;
    }

    setStage('verifying');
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

    if (safeInitialTokenHash) {
      void verifyWithTokenHash(safeInitialTokenHash);
      return;
    }

    void verify(safeInitialEmail, safeInitialCode);
  }, [
    safeInitialCode,
    safeInitialEmail,
    safeInitialTokenHash,
    shouldAutoVerify,
    verify,
    verifyWithTokenHash,
  ]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void verify(email, digits.join(''));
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

  function updateDigitAt(index: number, value: string) {
    const cleaned = value.replace(/\D/g, '');

    if (!cleaned) {
      setDigits((current) => {
        const next = [
          ...current,
        ];

        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const next = copyDigits(digits, index, cleaned);
      setDigits(next);
      const lastFilled = Math.min(
        index + cleaned.length,
        CODE_LENGTH - 1,
      );

      inputRefs.current[lastFilled]?.focus();

      if (next.every(Boolean)) {
        void verify(email, next.join(''));
      }

      return;
    }

    const next = [
      ...digits,
    ];
    next[index] = cleaned;
    setDigits((current) => {
      const updated = [
        ...current,
      ];

      updated[index] = cleaned;
      return updated;
    });

    if (index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    if (next.every(Boolean)) {
      void verify(email, next.join(''));
    }
  }

  function handleDigitKeyDown(
    index: number,
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === 'Backspace') {
      if (digits[index]) {
        event.preventDefault();
        setDigits((current) => {
          const next = [
            ...current,
          ];

          next[index] = '';
          return next;
        });
        return;
      }

      if (index > 0) {
        event.preventDefault();
        setDigits((current) => {
          const next = [
            ...current,
          ];

          next[index - 1] = '';
          return next;
        });
        inputRefs.current[index - 1]?.focus();
      }

      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
      return;
    }

    if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleDigitPaste(
    index: number,
    event: ClipboardEvent<HTMLInputElement>,
  ) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '');

    if (!pasted) {
      return;
    }

    event.preventDefault();
    const startIndex = pasted.length >= CODE_LENGTH ? 0 : index;
    const next = copyDigits(digits, startIndex, pasted);
    setDigits(next);
    const focusIndex = Math.min(
      startIndex + pasted.length,
      CODE_LENGTH - 1,
    );

    inputRefs.current[focusIndex]?.focus();

    if (next.every(Boolean)) {
      void verify(email, next.join(''));
    }
  }

  const isBusy = isSubmitting || stage === 'verifying';
  const resendLabel = cooldown > 0
    ? `Resend in ${formatCooldown(cooldown)}`
    : 'Resend code';

  return (
    <main
      aria-labelledby="verify-email-heading"
      className="relative flex min-h-svh flex-col overflow-hidden bg-auth-bg px-2xl py-5xl text-auth-text auth:px-5xl"
    >
      <Link
        className="inline-flex w-fit items-center gap-sm text-xs font-medium text-auth-muted transition hover:text-auth-text"
        href="/login"
      >
        <ArrowLeft
          aria-hidden="true"
          className="size-lg"
        />
        <span>Back</span>
      </Link>

      <section
        className="relative left-1/2 flex max-w-full flex-1 -translate-x-1/2 flex-col items-center justify-center py-4xl text-center"
        style={{
          width: 'min(calc(100vw - 4rem), 25.625rem)',
          minWidth: 0,
        }}
      >
        <span
          aria-hidden="true"
          className="grid size-7xl place-items-center rounded-2xl border border-auth-blue/45 bg-auth-surface text-auth-blue"
        >
          {stage === 'verified' ? (
            <CircleCheck className="size-2xl" />
          ) : (
            <Bell className="size-2xl" />
          )}
        </span>

        <p className="mt-2xl text-tiny font-bold uppercase tracking-caps text-auth-blue">
          {stage === 'verified' ? 'EMAIL VERIFIED' : 'CHECK YOUR EMAIL'}
        </p>
        <h1
          className="mt-sm text-3xl font-semibold leading-tight tracking-tight text-auth-text auth:text-4xl"
          id="verify-email-heading"
        >
          {stage === 'verified'
            ? 'Email verified'
            : 'Verify it\'s really you.'}
        </h1>

        {stage === 'verified' ? (
          <>
            <p
              className="mt-md w-full min-w-0 max-w-sm text-sm leading-relaxed text-auth-muted"
              style={{
                alignSelf: 'stretch',
                flex: '0 0 auto',
                maxWidth: 'calc(100vw - 4rem)',
                width: '24rem',
              }}
            >
              Your email address is confirmed. Sign in to open your account.
            </p>
            <Link
              className="group mt-3xl flex h-6xl w-full items-center justify-between rounded-xl bg-auth-blue px-xl text-sm font-semibold text-auth-ink transition hover:bg-auth-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-auth-blue/50"
              href="/login"
            >
              <span>Go to sign in</span>
              <ArrowRight
                aria-hidden="true"
                className="size-xl transition group-hover:translate-x-xs"
              />
            </Link>
          </>
        ) : null}

        {stage === 'verifying' ? (
          <p
            className="mt-md w-full min-w-0 max-w-sm text-sm leading-relaxed text-auth-muted"
            role="status"
            style={{
              alignSelf: 'stretch',
              flex: '0 0 auto',
              maxWidth: 'calc(100vw - 4rem)',
              width: '24rem',
            }}
          >
            Verifying your email. Hang on a moment.
          </p>
        ) : null}

        {stage === 'form' ? (
          <>
            <p
              className="mt-md w-full min-w-0 max-w-sm text-sm leading-relaxed text-auth-muted"
              style={{
                alignSelf: 'stretch',
                flex: '0 0 auto',
                maxWidth: 'calc(100vw - 4rem)',
                width: '24rem',
              }}
            >
              {email ? (
                <>
                  We sent a 6-digit code to{' '}
                  <strong className="font-semibold text-auth-text">
                    {maskEmail(email)}
                  </strong>
                  . The code expires in 10 minutes.
                </>
              ) : (
                'Enter the email address you signed up with and the 6-digit code we sent you.'
              )}
            </p>

            <ValidatedForm
              className="mt-3xl grid w-full gap-md"
              onSubmit={handleSubmit}
            >
              {showEmailField ? (
                <EmailField
                  autoComplete="email"
                  id="verify-email"
                  label="Email address"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                  value={email}
                  variant="auth"
                />
              ) : null}

              <div
                aria-labelledby="verify-code-label"
                className="grid grid-cols-6 gap-sm auth:gap-md"
                role="group"
              >
                <span
                  className="sr-only"
                  id="verify-code-label"
                >
                  Verification code
                </span>
                {digits.map((digit, index) => {
                  return (
                    <input
                      aria-label={`Verification code digit ${
                        index + 1
                      } of ${CODE_LENGTH}`}
                      autoComplete={index === 0 ? 'one-time-code' : 'off'}
                      className="h-13 w-full min-w-0 rounded-lg border border-auth-border-strong bg-auth-surface text-center text-xl font-semibold text-auth-text caret-auth-blue outline-none transition focus:border-auth-blue focus:ring-2 focus:ring-auth-blue/25 auth:h-14 auth:text-2xl"
                      inputMode="numeric"
                      key={index}
                      maxLength={1}
                      onChange={(event) => {
                        updateDigitAt(index, event.target.value);
                      }}
                      onKeyDown={(event) => {
                        handleDigitKeyDown(index, event);
                      }}
                      onPaste={(event) => {
                        handleDigitPaste(index, event);
                      }}
                      pattern="[0-9]*"
                      ref={(element) => {
                        inputRefs.current[index] = element;
                      }}
                      type="text"
                      value={digit}
                    />
                  );
                })}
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

              <AuthSubmitButton disabled={isBusy || isResending}>
                {isSubmitting ? 'Verifying...' : 'Verify email'}
              </AuthSubmitButton>
            </ValidatedForm>

            <p
              className={`${authNoteClass} flex flex-wrap items-center justify-center gap-xs`}
            >
              <span>Didn&apos;t get a code?</span>
              <button
                className={authTextButtonClass}
                disabled={cooldown > 0 || isResending || isBusy}
                onClick={() => {
                  void handleResend();
                }}
                type="button"
              >
                {isResending ? 'Sending...' : resendLabel}
              </button>
            </p>
          </>
        ) : null}
      </section>
    </main>
  );
}
