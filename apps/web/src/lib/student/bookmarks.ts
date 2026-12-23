import {
  readStoredStringArray,
  writeStoredStringArray,
} from './storage';

export const BOOKMARKS_STORAGE_KEY = 'catlas:bookmarks';

export function readBookmarkedPlaceIds(): string[] {
  return readStoredStringArray(BOOKMARKS_STORAGE_KEY);
}

export function writeBookmarkedPlaceIds(
  ids: readonly string[],
): void {
  writeStoredStringArray(BOOKMARKS_STORAGE_KEY, ids);
}

export function toggleBookmarkedPlaceId(
  ids: readonly string[],
  placeId: string,
): string[] {
  if (ids.includes(placeId)) {
    return ids.filter((id) => id !== placeId);
  }

  return [
    ...ids,
    placeId,
  ];
}
