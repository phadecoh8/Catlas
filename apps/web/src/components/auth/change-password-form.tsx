'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useState,
  type FormEvent,
} from 'react';
import {
  AuthShell,
} from '@/components/auth/auth-shell';
import {
  AuthSubmitButton,
} from '@/components/auth/auth-submit-button';
import {
  PasswordField,
} from '@/components/auth/password-fields';
import {
  requestPasswordReset,
} from '@/lib/auth/client';
import {
  isPasswordValid,
  PASSWORD_POLICY_MESSAGE,
} from '@/lib/auth/password-policy';
import {
  appErrorClass,
  appSuccessClass,
  authErrorClass,
  authFormClass,
  authNoteClass,
  authSuccessClass,
} from '@/components/auth/auth-field-styles';

type ChangePasswordResponse = {
  error?: {
    message?: string;
  };
  message?: string;
  redirectTo?: string;
};

export function ChangePasswordForm({
  email = '',
  variant = 'required',
}: {
  email?: string;
  variant?: 'required' | 'account';
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [message, setMessage] = useState('');
  const isAccount = variant === 'account';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setErrorMessage('');
    setMessage('');

    const formData = new FormData(form);
    const currentPassword = String(formData.get('currentPassword') ?? '');
    const newPassword = String(formData.get('newPassword') ?? '');
    const confirmPassword = String(formData.get('confirmPassword') ?? '');

    if (!isPasswordValid(newPassword)) {
      setErrorMessage(PASSWORD_POLICY_MESSAGE);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('The new passwords do not match.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/password', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as ChangePasswordResponse | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message
          ?? 'We could not update your password. Please try again later.',
        );
        return;
      }

      setMessage(result?.message ?? 'Password updated.');

      if (isAccount) {
        form.reset();
        return;
      }

      window.location.assign(result?.redirectTo || '/home');
    } catch {
      setErrorMessage(
        'Password changes are unavailable right now. Try again shortly.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleEmailReset() {
    setErrorMessage('');
    setMessage('');
    setIsSubmitting(true);

    try {
      const result = await requestPasswordReset(email);

      if (!result.ok) {
        setErrorMessage(result.reason === 'rate_limited'
          ? 'Too many reset requests. Wait a little and try again.'
          : 'Password reset is unavailable right now. Try again shortly.');
        return;
      }

      setMessage(
        'If an account exists for this email, we sent a reset code and link. '
        + 'Check your inbox to finish changing your password.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const fieldVariant = isAccount ? 'app' : 'auth';
  const formClass = isAccount ? 'grid gap-lg' : authFormClass;
  const errorClass = isAccount ? appErrorClass : authErrorClass;
  const successClass = isAccount ? appSuccessClass : authSuccessClass;

  if (isAccount) {
    return (
      <section className="account-password-reset">
        <div className="account-password-reset-copy">
          <h2>Reset with your email</h2>
          <p>
            We’ll send a secure code and link to the email address on your
            account. You can choose a new password without entering the old
            one.
          </p>
          <span>{email}</span>
        </div>
        {errorMessage ? (
          <p className={errorClass} role="alert">
            {errorMessage}
          </p>
        ) : null}
        {message ? (
          <p className={successClass} role="status">
            {message}
          </p>
        ) : null}
        <button
          className="primary-action"
          disabled={isSubmitting}
          onClick={() => void handleEmailReset()}
          type="button"
        >
          {isSubmitting ? 'SENDING...' : 'SEND RESET EMAIL'}
        </button>
      </section>
    );
  }

  const form = (
    <ValidatedForm
      className={formClass}
      onSubmit={handleSubmit}
    >
      <PasswordField
        autoComplete="current-password"
        autoFocus
        id="current-password"
        label={
          isAccount ? 'Current password' : 'Current temporary password'
        }
        name="currentPassword"
        required
        variant={fieldVariant}
      />

      <PasswordField
        autoComplete="new-password"
        id="new-password"
        label="New password"
        maxLength={8}
        minLength={6}
        name="newPassword"
        pattern="(?=.*[A-Z])(?=.*[0-9])(?=.*[#$%&*!]).{6,8}"
        required
        variant={fieldVariant}
      />

      <PasswordField
        autoComplete="new-password"
        id="confirm-password"
        label="Confirm new password"
        maxLength={8}
        minLength={6}
        name="confirmPassword"
        pattern="(?=.*[A-Z])(?=.*[0-9])(?=.*[#$%&*!]).{6,8}"
        required
        variant={fieldVariant}
      />

      {errorMessage ? (
        <p
          className={errorClass}
          role="alert"
        >
          {errorMessage}
        </p>
      ) : null}

      {message ? (
        <p
          className={successClass}
          role="status"
        >
          {message}
        </p>
      ) : null}

      <AuthSubmitButton
        disabled={isSubmitting}
        variant={isAccount ? 'app' : 'auth'}
      >
        {isSubmitting ? 'Updating...' : 'Update password'}
      </AuthSubmitButton>
    </ValidatedForm>
  );

  if (isAccount) {
    return (
      <section
        aria-label="Update your password"
        className="mt-md grid gap-lg"
      >
        <p className="text-xs leading-relaxed text-[var(--color-muted)]">
          {PASSWORD_POLICY_MESSAGE}
        </p>
        {form}
      </section>
    );
  }

  return (
    <AuthShell
      description="Replace the temporary password before continuing."
      eyebrow="ACCOUNT SECURITY"
      title="Change your password"
      titleId="change-password-heading"
    >
      {form}

      <p className={authNoteClass}>
        {PASSWORD_POLICY_MESSAGE}
      </p>
    </AuthShell>
  );
}
