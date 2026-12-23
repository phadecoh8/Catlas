'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  Bookmark,
  Check,
} from 'lucide-react';

export function BookmarkButton({
  placeId,
  initialSaved,
}: {
  placeId: string;
  initialSaved?: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved ?? false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (initialSaved !== undefined) {
      return;
    }

    let active = true;

    async function loadSaved() {
      try {
        const response = await fetch(
          `/api/student/bookmarks/${encodeURIComponent(placeId)}`,
          {
            cache: 'no-store',
          },
        );

        if (!active || !response.ok) {
          return;
        }

        const result = (await response.json()) as {
          saved?: boolean;
        };

        if (active) {
          setSaved(result.saved === true);
        }
      } catch {
        // Bookmark state stays unsaved until the request succeeds.
      }
    }

    void loadSaved();

    return () => {
      active = false;
    };
  }, [
    initialSaved,
    placeId,
  ]);

  async function handleToggle() {
    setIsBusy(true);
    setErrorMessage('');

    try {
      const response = await fetch(
        `/api/student/bookmarks/${encodeURIComponent(placeId)}`,
        {
          method: saved ? 'DELETE' : 'PUT',
        },
      );
      const result = (await response.json()
        .catch(() => null)) as {
          saved?: boolean;
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message ?? 'We could not update this saved place.',
        );
        return;
      }

      setSaved(result?.saved === true);
    } catch {
      setErrorMessage('We could not update this saved place. Try again.');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <>
      <button
        aria-pressed={saved}
        className={`outline-action bookmark-action${saved ? ' is-saved' : ''}`}
        disabled={isBusy}
        onClick={() => void handleToggle()}
        type="button"
      >
        {saved ? (
          <Check aria-hidden="true" />
        ) : (
          <Bookmark aria-hidden="true" />
        )}
        {saved ? 'SAVED' : 'SAVE PLACE'}
      </button>
      {errorMessage ? (
        <p className="building-note" role="alert">
          {errorMessage}
        </p>
      ) : null}
    </>
  );
}
