'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  Bookmark,
  Check,
} from 'lucide-react';
import {
  readBookmarkedPlaceIds,
  toggleBookmarkedPlaceId,
  writeBookmarkedPlaceIds,
} from '@/lib/student/bookmarks';

export function BookmarkButton({
  placeId,
}: {
  placeId: string;
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(readBookmarkedPlaceIds()
      .includes(placeId));
  }, [placeId]);

  function handleToggle() {
    const nextIds = toggleBookmarkedPlaceId(
      readBookmarkedPlaceIds(),
      placeId,
    );

    writeBookmarkedPlaceIds(nextIds);
    setSaved(nextIds.includes(placeId));
  }

  return (
    <button
      aria-pressed={saved}
      className={`outline-action bookmark-action${saved ? ' is-saved' : ''}`}
      onClick={handleToggle}
      type="button"
    >
      {saved ? (
        <Check aria-hidden="true" />
      ) : (
        <Bookmark aria-hidden="true" />
      )}
      {saved ? 'SAVED ON THIS DEVICE' : 'SAVE PLACE'}
    </button>
  );
}
