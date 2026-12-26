'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useId,
  useState,
  type FormEvent,
} from 'react';
import {
  useRouter,
} from 'next/navigation';

type AccountUpdateResponse = {
  profile?: {
    firstName?: string;
    surname?: string;
  };
  error?: {
    message?: string;
  };
};

export function AccountForm({
  firstName,
  surname,
  school,
  department,
}: {
  firstName: string;
  surname: string;
  school: string;
  department: string;
}) {
  const router = useRouter();
  const firstNameId = useId();
  const surnameId = useId();
  const [firstNameValue, setFirstNameValue] = useState(firstName);
  const [surnameValue, setSurnameValue] = useState(surname);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const nextFirstName = firstNameValue.trim();
    const nextSurname = surnameValue.trim();

    if (!nextFirstName || !nextSurname) {
      setErrorMessage('Enter your first name and surname.');
      return;
    }

    setIsSaving(true);

    try {
      const response = await fetch('/api/auth/account', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          firstName: nextFirstName,
          surname: nextSurname,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | AccountUpdateResponse
        | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message
          ?? 'We could not update your account details.',
        );
        return;
      }

      setFirstNameValue(result?.profile?.firstName ?? nextFirstName);
      setSurnameValue(result?.profile?.surname ?? nextSurname);
      setSuccessMessage('Account details updated.');
      router.refresh();
    } catch {
      setErrorMessage(
        'We could not update your account details. Try again later.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ValidatedForm className="account-form" onSubmit={handleSubmit}>
      <section className="account-fields">
        <div className="account-field">
          <label htmlFor={surnameId}>
            <h2>Surname</h2>
          </label>
          <input
            autoComplete="family-name"
            className="account-name-input"
            disabled={isSaving}
            id={surnameId}
            maxLength={80}
            onChange={(event) => setSurnameValue(event.target.value)}
            required
            type="text"
            value={surnameValue}
          />
        </div>
        <div className="account-field">
          <label htmlFor={firstNameId}>
            <h2>First name</h2>
          </label>
          <input
            autoComplete="given-name"
            className="account-name-input"
            disabled={isSaving}
            id={firstNameId}
            maxLength={80}
            onChange={(event) => setFirstNameValue(event.target.value)}
            required
            type="text"
            value={firstNameValue}
          />
        </div>
        <div className="account-field">
          <h2>School</h2>
          <p>{school}</p>
        </div>
        <div className="account-field">
          <h2>Department</h2>
          <p>{department}</p>
        </div>
      </section>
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
        className="primary-action account-save-button"
        disabled={isSaving}
        type="submit"
      >
        {isSaving ? 'SAVING...' : 'SAVE CHANGES'}
      </button>
    </ValidatedForm>
  );
}
