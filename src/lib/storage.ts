import { createReadStream } from 'node:fs';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { del, get, head, issueSignedToken, list, presignUrl, put } from '@vercel/blob';
import { countBlobOperations } from './storage-usage';

// Two drivers: private Vercel Blob in production (browsers read it only via short-lived signed
// URLs) and a local .data/photos folder in development.

export type StoredFile = { body: ReadableStream<Uint8Array>; size: number | null };
export type ListedFile = { pathname: string; uploadedAt: Date };

export interface PhotoStorage {
  save(pathname: string, data: Uint8Array, contentType: string): Promise<void>;
  read(pathname: string): Promise<StoredFile | null>;
  size(pathname: string): Promise<number | null>;
  remove(pathnames: string[]): Promise<void>;
  list(prefix: string): Promise<ListedFile[]>;
  removeFolder(prefix: string): Promise<void>;
  /** A short-lived direct URL, or null when the app has to stream the file. */
  signedUrl(pathname: string): Promise<string | null>;
}

/** Keys never change once written, so caches may keep them for a year. */
const YEAR_SECONDS = 60 * 60 * 24 * 365;
const SIGNED_URL_MS = 15 * 60 * 1000;

const blobStorage: PhotoStorage = {
  async save(pathname, data, contentType) {
    await put(pathname, Buffer.from(data), {
      access: 'private',
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: YEAR_SECONDS,
    });
    await countBlobOperations(1);
  },
  async read(pathname) {
    const result = await get(pathname, { access: 'private' });
    if (!result || result.statusCode !== 200) return null;
    return { body: result.stream, size: result.blob.size };
  },
  async size(pathname) {
    try {
      return (await head(pathname)).size;
    } catch {
      return null;
    }
  },
  async remove(pathnames) {
    if (pathnames.length > 0) await del(pathnames);
  },
  async list(prefix) {
    const files: ListedFile[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      await countBlobOperations(1);
      for (const blob of page.blobs)
        files.push({ pathname: blob.pathname, uploadedAt: blob.uploadedAt });
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return files;
  },
  async removeFolder(prefix) {
    const files = await blobStorage.list(prefix);
    for (let start = 0; start < files.length; start += 1000) {
      await blobStorage.remove(files.slice(start, start + 1000).map((file) => file.pathname));
    }
  },
  async signedUrl(pathname) {
    const validUntil = Date.now() + SIGNED_URL_MS;
    const token = await issueSignedToken({ pathname, operations: ['get'], validUntil });
    const { presignedUrl } = await presignUrl(token, {
      operation: 'get',
      pathname,
      access: 'private',
      validUntil,
    });
    return presignedUrl;
  },
};

const LOCAL_ROOT = path.join(process.cwd(), '.data', 'photos');

function localPath(pathname: string) {
  const file = path.resolve(LOCAL_ROOT, pathname);
  if (!file.startsWith(LOCAL_ROOT + path.sep)) throw new Error(`Invalid photo key: ${pathname}`);
  return file;
}

const localStorage: PhotoStorage = {
  async save(pathname, data) {
    const file = localPath(pathname);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  },
  async read(pathname) {
    const file = localPath(pathname);
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) return null;
    const body = Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>;
    return { body, size: info.size };
  },
  async size(pathname) {
    const info = await stat(localPath(pathname)).catch(() => null);
    return info?.isFile() ? info.size : null;
  },
  async remove(pathnames) {
    await Promise.all(pathnames.map((pathname) => rm(localPath(pathname), { force: true })));
  },
  async list(prefix) {
    const folder = localPath(prefix);
    const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch(() => []);
    return Promise.all(
      entries
        .filter((entry) => entry.isFile())
        .map(async (entry) => {
          const file = path.join(entry.parentPath, entry.name);
          const info = await stat(file);
          const pathname = path.relative(LOCAL_ROOT, file).split(path.sep).join('/');
          return { pathname, uploadedAt: info.mtime };
        }),
    );
  },
  async removeFolder(prefix) {
    await rm(localPath(prefix), { recursive: true, force: true });
  },
  async signedUrl() {
    return null;
  },
};

/** True when photos go to Vercel Blob; the browser then uploads originals to it directly. */
export function usesBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

export function getStorage(): PhotoStorage {
  if (usesBlob()) return blobStorage;
  // Vercel functions have no persistent disk, so a missing Blob store is a setup error.
  if (process.env.VERCEL) {
    throw new Error('Photo storage is not set up: connect a Vercel Blob store to the project.');
  }
  return localStorage;
}

/** About the first `limit` bytes of a file, enough to read an image's type and size. */
export async function readStart(storage: PhotoStorage, pathname: string, limit: number) {
  const file = await storage.read(pathname);
  if (!file) return null;
  const reader = file.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (length < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    length += value.length;
  }
  await reader.cancel().catch(() => {});
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
