'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useState,
  type FormEvent,
} from 'react';
import {
  Flag,
  X,
} from 'lucide-react';

const problemTypes = [
  {
    value: 'wrong_location',
    label: 'Wrong location',
  },
  {
    value: 'wrong_photo',
    label: 'Wrong photo',
  },
  {
    value: 'wrong_details',
    label: 'Wrong office or room details',
  },
  {
    value: 'app_bug',
    label: 'App bug',
  },
  {
    value: 'other',
    label: 'Other',
  },
];

type ReportResponse = {
  error?: {
    message?: string;
  };
};

export function ReportProblemDialog({
  locationId,
}: {
  locationId: string;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('');
  const [note, setNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSent, setIsSent] = useState(false);

  function closeDialog() {
    setOpen(false);
    setType('');
    setNote('');
    setErrorMessage('');
    setIsSent(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    if (!type) {
      setErrorMessage('Choose what is wrong with this place.');
      return;
    }

    setIsSending(true);

    try {
      const response = await fetch('/api/student/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          locationId,
          type,
          note: note.trim() || null,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as ReportResponse | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message
          ?? 'We could not send your report. Please try again later.',
        );
        return;
      }

      setIsSent(true);
    } catch {
      setErrorMessage(
        'We could not send your report. Please try again later.',
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <>
      <button
        className="report-problem-trigger"
        onClick={() => setOpen(true)}
        type="button"
      >
        <Flag aria-hidden="true" />
        REPORT A PROBLEM
      </button>

      {open ? (
        <div
          className="report-problem-overlay"
          onClick={closeDialog}
          role="presentation"
        >
          <section
            aria-labelledby="report-problem-heading"
            aria-modal="true"
            className="report-problem-sheet"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="sheet-handle" />
            <header className="report-problem-header">
              <h2 id="report-problem-heading">Report a problem</h2>
              <button
                aria-label="Close report form"
                onClick={closeDialog}
                type="button"
              >
                <X aria-hidden="true" />
              </button>
            </header>

            {isSent ? (
              <div className="report-problem-success" role="status">
                <h3>Thank you</h3>
                <p>
                  Your report was sent to your School dashboard for review.
                </p>
                <button
                  className="primary-action"
                  onClick={closeDialog}
                  type="button"
                >
                  Done
                </button>
              </div>
            ) : (
              <ValidatedForm onSubmit={(event) => void handleSubmit(event)}>
                <fieldset className="report-problem-options">
                  <legend className="sr-only">Problem type</legend>
                  {problemTypes.map(({
                    value, label,
                  }) => (
                    <label className="report-problem-option" key={value}>
                      <span>{label}</span>
                      <input
                        checked={type === value}
                        name="type"
                        onChange={(event) => setType(event.target.value)}
                        required
                        type="radio"
                        value={value}
                      />
                    </label>
                  ))}
                </fieldset>
                <label className="sr-only" htmlFor="report-problem-note">
                  Tell us what is wrong
                </label>
                <textarea
                  id="report-problem-note"
                  maxLength={1000}
                  name="note"
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Tell us what is wrong"
                  rows={3}
                  value={note}
                />
                {errorMessage ? (
                  <p className="report-problem-error" role="alert">
                    {errorMessage}
                  </p>
                ) : null}
                <button
                  className="primary-action"
                  disabled={isSending}
                  type="submit"
                >
                  {isSending ? 'Sending...' : 'Send'}
                </button>
              </ValidatedForm>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
