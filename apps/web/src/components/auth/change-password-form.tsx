'use client';

import Link from 'next/link';
import {
  useState,
  type FormEvent,
} from 'react';
import {
  CatlasLogo,
} from '@/components/layout/logo';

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

  const form = (
    <form className="admin-login-form" onSubmit={handleSubmit}>
      <label
        className="admin-login-field"
        htmlFor="current-password"
      >
        <span>
          {isAccount ? 'Current password' : 'Current temporary password'}
        </span>
        <input
          autoComplete="current-password"
          autoFocus
          id="current-password"
          name="currentPassword"
          required
          type="password"
        />
      </label>

      <label
        className="admin-login-field"
        htmlFor="new-password"
      >
        <span>New password</span>
        <input
          autoComplete="new-password"
          id="new-password"
          minLength={12}
          name="newPassword"
          required
          type="password"
        />
      </label>

      <label
        className="admin-login-field"
        htmlFor="confirm-password"
      >
        <span>Confirm new password</span>
        <input
          autoComplete="new-password"
          id="confirm-password"
          minLength={12}
          name="confirmPassword"
          required
          type="password"
        />
      </label>

      {errorMessage ? (
        <p className="admin-login-error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {message ? (
        <p className="auth-success-note" role="status">
          {message}
        </p>
      ) : null}

      <button
        className="admin-login-submit"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting ? 'Updating...' : 'Update password'}
      </button>
    </form>
  );

  if (isAccount) {
    return (
      <section
        aria-label="Update your password"
        className="account-password-card"
      >
        <p className="admin-login-description">
          Use at least 12 characters for your new password.
        </p>
        {form}
      </section>
    );
  }

  return (
    <main className="admin-login-page">
      <section
        aria-labelledby="change-password-heading"
        className="admin-login-card"
      >
        <Link aria-label="Catlas home" className="admin-login-brand" href="/">
          <CatlasLogo className="admin-login-logo" />
          <span>Catlas</span>
        </Link>

        <p className="admin-login-eyebrow">ACCOUNT SECURITY</p>
        <h1 id="change-password-heading">Change your password</h1>
        <p className="admin-login-description">
          Replace the temporary password before continuing to your dashboard.
        </p>

        {form}

        <p className="admin-login-description">
          Use at least 12 characters for the new password.
        </p>
      </section>
    </main>
  );
}
