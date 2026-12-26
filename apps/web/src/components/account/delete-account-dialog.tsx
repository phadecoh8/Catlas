'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useState,
  type FormEvent,
} from 'react';
import {
  createClient,
} from '@/lib/supabase/client';

type DeleteAccountResponse = {
  error?: {
    message?: string;
  };
};

type CheckKey = 'account' | 'data' | 'irreversible';

const confirmationChecks: {
  key: CheckKey;
  label: string;
}[] = [
  {
    key: 'account',
    label: 'I understand my account and profile will be deleted.',
  },
  {
    key: 'data',
    label: 'I understand my bookmarks and notification history will be removed.',
  },
  {
    key: 'irreversible',
    label: 'I understand this cannot be undone.',
  },
];

function emptyChecks(): Record<CheckKey, boolean> {
  return {
    account: false,
    data: false,
    irreversible: false,
  };
}

export function DeleteAccountDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [checks, setChecks] = useState<Record<CheckKey, boolean>>(emptyChecks);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const allChecked = confirmationChecks.every((check) => {
    return checks[check.key];
  });

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (confirmation !== 'delete account' || !allChecked) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          confirmation,
          confirmed: true,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | DeleteAccountResponse
          | null;

        setErrorMessage(
          body?.error?.message
          ?? 'We could not delete your account. Please try again later.',
        );
        return;
      }

      try {
        await createClient().auth.signOut({
          scope: 'local',
        });
      } catch {
        // The deleted account cannot use its old session anyway.
      }

      window.location.assign('/login');
    } catch {
      setErrorMessage('We could not delete your account. Please try again later.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function closeDialog() {
    setIsOpen(false);
    setConfirmation('');
    setChecks(emptyChecks());
    setErrorMessage('');
  }

  function toggleCheck(key: CheckKey, checked: boolean) {
    setChecks((current) => {
      return {
        ...current,
        [key]: checked,
      };
    });
  }

  return (
    <>
      <button
        className="delete-account-trigger"
        onClick={() => setIsOpen(true)}
        type="button"
      >
        Delete account
      </button>

      {isOpen ? (
        <div
          className="delete-account-overlay"
          onClick={closeDialog}
          role="presentation"
        >
          <section
            aria-describedby="delete-account-warning"
            aria-labelledby="delete-account-heading"
            aria-modal="true"
            className="delete-account-dialog"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <h2 id="delete-account-heading">
              Confirm account deletion
            </h2>
            <ValidatedForm onSubmit={deleteAccount}>
              <label htmlFor="delete-account-confirmation">
                Type delete account to confirm
              </label>
              <input
                autoComplete="off"
                id="delete-account-confirmation"
                onChange={(event) => setConfirmation(event.target.value)}
                placeholder="delete account"
                type="text"
                value={confirmation}
              />
              <fieldset className="delete-account-checks">
                <legend className="sr-only">
                  Confirm the effects of deleting your account
                </legend>
                {confirmationChecks.map((check) => {
                  return (
                    <label className="delete-account-check" key={check.key}>
                      <input
                        checked={checks[check.key]}
                        onChange={(event) => {
                          return toggleCheck(check.key, event.target.checked);
                        }}
                        type="checkbox"
                      />
                      <span>{check.label}</span>
                    </label>
                  );
                })}
              </fieldset>
              <p id="delete-account-warning">
                This cannot be undone. Your data is removed immediately.
              </p>
              {errorMessage ? (
                <p className="delete-account-error" role="alert">
                  {errorMessage}
                </p>
              ) : null}
              <div className="delete-account-actions">
                <button
                  className="delete-account-cancel"
                  onClick={closeDialog}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="delete-account-confirm"
                  disabled={
                    confirmation !== 'delete account'
                    || !allChecked
                    || isSubmitting
                  }
                  type="submit"
                >
                  {isSubmitting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </ValidatedForm>
          </section>
        </div>
      ) : null}
    </>
  );
}
