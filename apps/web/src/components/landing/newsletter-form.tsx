'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  type FormEvent,
  useId,
  useRef,
  useState,
} from 'react';
import {
  EmailField,
} from '@/components/auth/password-fields';

type SubmissionState = 'idle' | 'submitting' | 'success' | 'error';

export function NewsletterForm() {
  const [submissionState, setSubmissionState] = useState<SubmissionState>(
    'idle',
  );
  const [message, setMessage] = useState('');
  const formStartedAt = useRef(Date.now());
  const formId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissionState('submitting');
    setMessage('');

    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    const payload = {
      email: formData.get('email'),
      consent: formData.get('consent') === 'on',
      website: formData.get('website'),
      startedAt: formStartedAt.current,
    };

    try {
      const response = await fetch('/api/newsletter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()
        .catch(() => null)) as {
          message?: string;
        } | null;

      if (!response.ok) {
        setSubmissionState('error');
        setMessage(
          result?.message ?? 'We could not subscribe this email address.',
        );
        return;
      }

      setSubmissionState('success');
      setMessage(
        result?.message ?? 'Check your inbox to confirm your subscription.',
      );
      formElement.reset();
    } catch {
      setSubmissionState('error');
      setMessage('We could not subscribe this email address. Try again.');
    }
  }

  return (
    <ValidatedForm
      className="waitlist-form newsletter-form"
      onSubmit={handleSubmit}
    >
      <EmailField
        autoComplete="email"
        fieldClassName="waitlist-field"
        id={`${formId}-newsletter-email`}
        label="Email address"
        name="email"
        placeholder="you@example.com"
        required
      />

      <label className="waitlist-consent">
        <input
          name="consent"
          required
          type="checkbox"
        />
        <span>
          I agree to receive Catlas newsletter updates and accept the{' '}
          <a href="/privacy-policy">Privacy Policy</a>
          {' and '}
          <a href="/terms-of-service">Terms of Service</a>.
        </span>
      </label>

      <label
        aria-hidden="true"
        className="waitlist-honeypot"
        htmlFor={`${formId}-newsletter-website`}
      >
        Website
        <input
          autoComplete="off"
          id={`${formId}-newsletter-website`}
          name="website"
          tabIndex={-1}
        />
      </label>

      {submissionState === 'error' ? (
        <p
          className="waitlist-message error"
          role="alert"
        >
          {message}
        </p>
      ) : null}

      {submissionState === 'success' ? (
        <p
          className="waitlist-message success"
          role="status"
        >
          {message}
        </p>
      ) : null}

      <button
        className="button waitlist-submit"
        disabled={submissionState === 'submitting'}
        type="submit"
      >
        {submissionState === 'submitting'
          ? 'Subscribing...'
          : 'Subscribe to updates'}
      </button>
    </ValidatedForm>
  );
}
