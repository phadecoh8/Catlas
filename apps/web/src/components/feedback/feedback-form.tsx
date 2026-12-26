'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useId,
  useState,
  type FormEvent,
} from 'react';

type FeedbackResponse = {
  feedback?: {
    id: string;
  };
  error?: {
    message?: string;
  };
};

export function FeedbackForm() {
  const messageId = useId();
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const trimmed = message.trim();

    if (!trimmed) {
      setErrorMessage('Write a message before sending feedback.');
      return;
    }

    setIsSending(true);

    try {
      const response = await fetch('/api/student/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: trimmed,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as FeedbackResponse | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message
          ?? 'We could not send your feedback. Try again shortly.',
        );
        return;
      }

      setMessage('');
      setSuccessMessage('Thank you. Your feedback was sent.');
    } catch {
      setErrorMessage('We could not reach the server. Try again shortly.');
    } finally {
      setIsSending(false);
    }
  }

  return (
    <ValidatedForm
      className="feedback-form"
      onSubmit={(event) => void handleSubmit(event)}
    >
      <label className="sr-only" htmlFor={messageId}>
        Share your feedback
      </label>
      <textarea
        disabled={isSending}
        id={messageId}
        maxLength={2000}
        name="message"
        onChange={(event) => setMessage(event.target.value)}
        placeholder="Share your feedback..."
        required
        rows={6}
        value={message}
      />
      {errorMessage ? (
        <p className="account-form-message account-form-error" role="alert">
          {errorMessage}
        </p>
      ) : null}
      {successMessage ? (
        <p
          className="account-form-message account-form-success"
          role="status"
        >
          {successMessage}
        </p>
      ) : null}
      <button
        className="primary-action"
        disabled={isSending}
        type="submit"
      >
        {isSending ? 'Sending...' : 'Send feedback'}
      </button>
    </ValidatedForm>
  );
}
