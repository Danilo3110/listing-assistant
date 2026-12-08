import { isStagedPair, type StagedPhoto } from './uploads';

// The edit form sends its photos in the order the owner arranged them, new uploads included.

/** A photo in the edit form, in its place: an original's id, or an upload to add there. */
export type PhotoEntry = string | StagedPhoto;

/** The form's list, or null when a request sends anything else. */
export function readPhotoEntries(value: unknown): PhotoEntry[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  return value.every((entry) => typeof entry === 'string' || isStagedPair(entry)) ? value : null;
}

/**
 * The originals in their new order. An upload a retried save already registered stands for that
 * photo; ids that aren't the item's, and anything sent twice, are dropped.
 */
export function orderOriginals(
  entries: PhotoEntry[],
  originals: { id: string; pathname: string }[],
): PhotoEntry[] {
  const byPathname = new Map(originals.map((photo) => [photo.pathname, photo.id]));
  const ids = new Set(originals.map((photo) => photo.id));
  const seen = new Set<string>();
  const order: PhotoEntry[] = [];
  for (const entry of entries) {
    const photo = typeof entry === 'string' ? entry : (byPathname.get(entry.full) ?? entry);
    const key = typeof photo === 'string' ? photo : photo.full;
    if (seen.has(key) || (typeof photo === 'string' && !ids.has(photo))) continue;
    seen.add(key);
    order.push(photo);
  }
  return order;
}

/** Listing photos in the owner's order. Any the agent added since follow, as they were. */
export function orderFinals(current: string[], wanted: string[]) {
  const first = [...new Set(wanted)].filter((id) => current.includes(id));
  return [...first, ...current.filter((id) => !first.includes(id))];
}
