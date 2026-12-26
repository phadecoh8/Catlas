import {
  readStoredStringArray,
  writeStoredStringArray,
} from '@/lib/student/storage';

export const GUEST_RECENT_SEARCHES_KEY = 'catlas:guest-recent-searches';
const MAX_GUEST_RECENT_SEARCHES = 5;

export function readGuestRecentSearches(): string[] {
  return readStoredStringArray(GUEST_RECENT_SEARCHES_KEY)
    .slice(0, MAX_GUEST_RECENT_SEARCHES);
}

export function writeGuestRecentSearches(
  searches: readonly string[],
): void {
  writeStoredStringArray(
    GUEST_RECENT_SEARCHES_KEY,
    searches.slice(0, MAX_GUEST_RECENT_SEARCHES),
  );
}

export function addGuestRecentSearch(
  searches: readonly string[],
  term: string,
): string[] {
  const trimmed = term.trim();

  if (!trimmed) {
    return [
      ...searches,
    ];
  }

  const normalized = trimmed.toLowerCase();
  const withoutDuplicate = searches.filter((item) => {
    return item.toLowerCase() !== normalized;
  });

  return [
    trimmed,
    ...withoutDuplicate,
  ].slice(0, MAX_GUEST_RECENT_SEARCHES);
}
