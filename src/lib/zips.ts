import { createHash } from 'node:crypto';
import { slugify } from './format';

// With Blob, an item's listing photos are zipped once and kept, one zip per account. Deleting by
// exact key costs nothing, while emptying a folder needs a paid list call first.

type ZipItem = { id: number; name: string; photos: { pathname: string }[] };

export function zipFolder(userId: string) {
  return `zips/${userId}/`;
}

/** The zip's file name, without the extension. */
export function zipBase(item: { id: number; name: string }) {
  return slugify(item.name, `stvar-${item.id}`);
}

/** Keyed by the photo set, so an unchanged set reuses the stored zip. */
export function zipPathname(userId: string, item: ZipItem) {
  const version = createHash('sha256')
    .update(item.photos.map((photo) => photo.pathname).join('|'))
    .digest('hex')
    .slice(0, 16);
  return `${zipFolder(userId)}${item.id}-${version}/${zipBase(item)}.zip`;
}

/** Keys of the zips these items may have stored. Items without listing photos have none. */
export function zipPathnames(userId: string, items: ZipItem[]) {
  return items.filter((item) => item.photos.length > 0).map((item) => zipPathname(userId, item));
}
