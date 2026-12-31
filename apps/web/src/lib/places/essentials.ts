export const ESSENTIAL_CATEGORIES = [
  'CBT centre',
  'ICT centre',
  'Mini mart',
  'Relaxation centre',
] as const;

export type EssentialCategory = typeof ESSENTIAL_CATEGORIES[number];

export function findEssentialCategory(
  value: string,
): EssentialCategory | null {
  const normalized = value.trim()
    .toLowerCase();

  if (!normalized) {
    return null;
  }

  return ESSENTIAL_CATEGORIES.find((category) => {
    return category.toLowerCase() === normalized;
  }) ?? null;
}

export function isEssentialCategory(value: string): boolean {
  return findEssentialCategory(value) !== null;
}
