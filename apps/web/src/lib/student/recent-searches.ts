import {
  readStoredStringArray,
  writeStoredStringArray,
} from './storage';

export const RECENT_SEARCHES_KEY = 'catlas:recent-searches';
const MAX_RECENT_SEARCHES = 5;

export function readRecentSearches(): string[] {
  return readStoredStringArray(RECENT_SEARCHES_KEY)
    .slice(0, MAX_RECENT_SEARCHES);
}

export function writeRecentSearches(
  searches: readonly string[],
): void {
  writeStoredStringArray(
    RECENT_SEARCHES_KEY,
    searches.slice(0, MAX_RECENT_SEARCHES),
  );
}

export function addRecentSearch(
  searches: readonly string[],
  term: string,
): string[] {
  const trimmed = term.trim();

  if (!trimmed) {
    return [...searches];
  }

  const normalized = trimmed.toLowerCase();
  const withoutDuplicate = searches.filter((item) => {
    return item.toLowerCase() !== normalized;
  });

  return [
    trimmed,
    ...withoutDuplicate,
  ].slice(0, MAX_RECENT_SEARCHES);
}
