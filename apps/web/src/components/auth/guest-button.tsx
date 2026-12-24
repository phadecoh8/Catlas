'use client';

import {
  useRouter,
} from 'next/navigation';
import {
  useState,
} from 'react';
import {
  UserRound,
} from 'lucide-react';

export function GuestButton({
  schoolId,
}: {
  schoolId: string;
}) {
  const router = useRouter();
  const [error, setError] = useState('');

  function handleContinue() {
    const trimmedSchoolId = schoolId.trim();

    if (!trimmedSchoolId) {
      setError('Choose your school to continue as a guest.');
      return;
    }

    setError('');
    router.push(`/guest?school=${encodeURIComponent(trimmedSchoolId)}`);
  }

  return (
    <div className="guest-continue">
      <p className="auth-divider">
        <span>or</span>
      </p>
      <button
        className="outline-action guest-continue-button"
        onClick={handleContinue}
        type="button"
      >
        <UserRound aria-hidden="true" />
        Continue as guest
      </button>
      {error ? (
        <p className="admin-login-error" role="alert">{error}</p>
      ) : null}
      <p className="auth-field-help guest-continue-help">
        Guests can search visitor-accessible places and use the campus map
        without an account.
      </p>
    </div>
  );
}
