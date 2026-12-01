/** Pure helpers for manual (drag and drop) ordering. */

/** Where a newly created item goes: above everything else. */
export function orderingForNewItem(currentMin: number | null | undefined): number {
  return (currentMin ?? 1) - 1;
}

/** True when `ids` is exactly the set of `existing` ids (any order, no duplicates). */
export function isSameIdSet(ids: readonly number[], existing: readonly number[]): boolean {
  if (ids.length !== existing.length) return false;
  const wanted = new Set(ids);
  return wanted.size === ids.length && existing.every((id) => wanted.has(id));
}
