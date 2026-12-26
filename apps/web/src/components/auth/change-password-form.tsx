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
  variant = 'required',
}: {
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

    if (newPassword.length < 12) {
      setErrorMessage('Your new password must be at least 12 characters.');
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

  const fieldVariant = isAccount ? 'app' : 'auth';
  const formClass = isAccount ? 'grid gap-lg' : authFormClass;
  const errorClass = isAccount ? appErrorClass : authErrorClass;
  const successClass = isAccount ? appSuccessClass : authSuccessClass;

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
        minLength={12}
        name="newPassword"
        required
        variant={fieldVariant}
      />

      <PasswordField
        autoComplete="new-password"
        id="confirm-password"
        label="Confirm new password"
        minLength={12}
        name="confirmPassword"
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
          Use at least 12 characters for your new password.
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
        Use at least 12 characters for the new password.
      </p>
    </AuthShell>
  );
}
