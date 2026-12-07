/**
 * The AI agent's processing CLI; the workflow is in docs/PROCESSING.md.
 *
 *   npm run agent -- list [--status all]
 *   npm run agent -- pull [--status WAITING] [--id 12]
 *   npm run agent -- render work/127.0.0.1-5186/12-columbia-jakna
 *   npm run agent -- push work/127.0.0.1-5186/12-columbia-jakna [--no-photos]
 *   npm run agent -- backup
 *
 * Reads AGENT_BASE_URL and AGENT_TOKEN from .env, or from --env (e.g. .env.agent for production).
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { z } from 'zod';
import { listingSchema } from '../src/lib/agent';
import { MAX_PHOTOS } from '../src/lib/catalog';
import { slugify } from '../src/lib/format';
import { keptArea } from '../src/lib/photo-edit';

// Long sides in px.
const FINAL_SIDE = 2000;
const PREVIEW_SIDE = 1600;
const THUMB_SIDE = 480;
/** Below Vercel's 4.5 MB request limit, leaving room for the thumbnail and form overhead. */
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    status: { type: 'string' },
    id: { type: 'string' },
    env: { type: 'string', default: '.env' },
    'no-photos': { type: 'boolean', default: false },
  },
});

if (existsSync(options.env)) process.loadEnvFile(options.env);
const BASE_URL = process.env.AGENT_BASE_URL ?? 'http://127.0.0.1:5186';
const TOKEN = process.env.AGENT_TOKEN ?? '';
// One folder per app: item ids restart at 1 in every database.
const APP_FOLDER = new URL(BASE_URL).host.replace(/[^a-z0-9.-]/gi, '-');
const WORK_DIR = path.resolve('work', APP_FOLDER);
const BACKUP_DIR = path.resolve('backups', APP_FOLDER);

/** Server values become file names, so anything that could leave the folder stops the run. */
function safe(value: string | number) {
  const text = String(value);
  if (!/^[\w-]+$/.test(text)) {
    throw new Error(`Unexpected value from ${BASE_URL}: ${text.slice(0, 40)}`);
  }
  return text;
}

/** 409 from a push: the item changed in the app after the pull. */
class ChangedError extends Error {}

async function api(pathname: string, init: RequestInit = {}) {
  if (TOKEN.length < 32) throw new Error('AGENT_TOKEN is missing or shorter than 32 characters.');
  const response = await fetch(new URL(pathname, BASE_URL), {
    ...init,
    headers: { authorization: `Bearer ${TOKEN}`, ...init.headers },
  });
  if (response.status === 409) throw new ChangedError(`${pathname} → 409`);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `${init.method ?? 'GET'} ${pathname} → ${response.status} ${body.slice(0, 500)}`,
    );
  }
  return response;
}

type AgentPhoto = {
  id: string;
  position: number;
  width: number;
  height: number;
  url: string;
  freed: boolean;
};
type AgentItem = {
  id: number;
  name: string | null;
  status: string;
  listingOutdated: boolean;
  photos: AgentPhoto[];
  listing: { title: string; ownerEdited?: boolean } | null;
  [key: string]: unknown;
};

async function fetchItems(status: string) {
  const response = await api(`/api/agent/items?status=${encodeURIComponent(status)}`);
  const { items } = (await response.json()) as { items: AgentItem[] };
  return items;
}

/** Reuses the item's existing folder even if its name changed. */
async function itemFolder(item: AgentItem) {
  await mkdir(WORK_DIR, { recursive: true });
  const existing = (await readdir(WORK_DIR)).find((name) => name.startsWith(`${item.id}-`));
  return path.join(WORK_DIR, existing ?? `${safe(item.id)}-${slugify(item.name ?? '', 'stvar')}`);
}

const number = (position: number) => safe(position).padStart(2, '0');

function extensionOf(contentType: string | null) {
  if (contentType?.includes('png')) return 'png';
  if (contentType?.includes('webp')) return 'webp';
  return 'jpg';
}

async function filesIn(folder: string, pattern: RegExp) {
  if (!existsSync(folder)) return [];
  return (await readdir(folder)).filter((name) => pattern.test(name)).sort();
}

async function list() {
  const items = await fetchItems(options.status ?? 'all');
  if (items.length === 0) return console.log('No items.');
  for (const item of items) {
    const flags = [
      item.listingOutdated && 'listing outdated',
      item.listing?.ownerEdited && 'owner edited',
    ]
      .filter(Boolean)
      .join(', ');
    console.log(
      `#${item.id}  ${item.status.padEnd(7)}  ${String(item.photos.length).padStart(2)} photos  ${item.name ?? '(no name)'}${flags ? `  [${flags}]` : ''}`,
    );
  }
}

/** Writes item.json, original/NN.* and smaller preview/NN.jpg copies for each item. */
async function pull() {
  // --id pulls the item whatever its status, e.g. to reprocess it.
  let items = await fetchItems(options.status ?? (options.id ? 'all' : 'WAITING'));
  if (options.id) items = items.filter((item) => String(item.id) === options.id);
  if (items.length === 0) return console.log('Nothing to process.');

  for (const item of items) {
    const folder = await itemFolder(item);
    await mkdir(path.join(folder, 'original'), { recursive: true });
    await mkdir(path.join(folder, 'preview'), { recursive: true });
    await writeFile(path.join(folder, 'item.json'), JSON.stringify(item, null, 2) + '\n');

    // Start clean, so photos the owner removed don't linger.
    for (const sub of ['original', 'preview']) {
      for (const name of await readdir(path.join(folder, sub)))
        await rm(path.join(folder, sub, name));
    }

    for (const photo of item.photos) {
      if (photo.freed) {
        console.warn(
          `#${item.id}: photo ${photo.position} has only its thumbnail left (see backups/).`,
        );
        continue;
      }
      const response = await api(new URL(photo.url).pathname);
      const bytes = Buffer.from(await response.arrayBuffer());
      const name = `${number(photo.position)}.${extensionOf(response.headers.get('content-type'))}`;
      await writeFile(path.join(folder, 'original', name), bytes);
      await sharp(bytes)
        .autoOrient()
        .resize(PREVIEW_SIDE, PREVIEW_SIDE, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 82 })
        .toFile(path.join(folder, 'preview', `${number(photo.position)}.jpg`));
    }

    const note = item.listingOutdated ? ' (changed after the listing was written)' : '';
    console.log(
      `#${item.id} ${item.name ?? ''}${note}\n   ${path.relative(process.cwd(), folder)}  ${item.photos.length} photos`,
    );
  }
}

const fraction = z.number().min(0).max(0.45);

/** One listing photo; array order is listing order and the first is the cover. */
const photoEditSchema = z.object({
  /** Number of an original (1 = original/01.*), or a file path inside the item folder. */
  source: z.union([z.int().min(1), z.string().min(1)]),
  /** Clockwise, for a photo saved sideways. */
  turn: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
  /** Straightening, degrees clockwise; empty corners are cropped away. */
  rotate: z.number().min(-10).max(10).optional(),
  /** Fraction of the width or height cut from each side, after straightening. */
  crop: z
    .object({ left: fraction, top: fraction, right: fraction, bottom: fraction })
    .partial()
    .optional(),
  brightness: z.number().min(0.6).max(1.5).optional(),
  contrast: z.number().min(0.6).max(1.5).optional(),
  saturation: z.number().min(0).max(1.6).optional(),
  sharpen: z.boolean().optional(),
});
const editsSchema = z.object({ photos: z.array(photoEditSchema).min(1).max(MAX_PHOTOS) });
type PhotoEdit = z.infer<typeof photoEditSchema>;

async function sourcePath(folder: string, source: PhotoEdit['source']) {
  if (typeof source === 'number') {
    const name = (await filesIn(path.join(folder, 'original'), /^\d+\./)).find((file) =>
      file.startsWith(`${number(source)}.`),
    );
    if (!name) throw new Error(`There is no original ${source} in ${folder}.`);
    return path.join(folder, 'original', name);
  }
  const file = path.resolve(folder, source);
  if (!file.startsWith(folder + path.sep) || !existsSync(file)) {
    throw new Error(`Source ${source} must be a file inside ${folder}.`);
  }
  return file;
}

async function renderPhoto(input: string, edit: PhotoEdit) {
  // Rotate on raw pixels, so the photo is compressed only once at the end.
  const metadata = await sharp(input).metadata();
  const sideways = (metadata.orientation ?? 1) >= 5;
  let width = sideways ? metadata.height : metadata.width;
  let height = sideways ? metadata.width : metadata.height;
  if (edit.turn === 90 || edit.turn === 270) [width, height] = [height, width];

  const angle = edit.rotate ?? 0;
  const turned = await sharp(input)
    .autoOrient()
    .rotate((edit.turn ?? 0) + angle, { background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  const raw = {
    width: turned.info.width,
    height: turned.info.height,
    channels: turned.info.channels,
  };

  const area = keptArea(raw, { width, height }, angle, edit.crop);

  const contrast = edit.contrast ?? 1;
  let image = sharp(turned.data, { raw })
    .extract(area)
    .modulate({ brightness: edit.brightness ?? 1, saturation: edit.saturation ?? 1 })
    .linear(contrast, 128 * (1 - contrast));
  if (edit.sharpen) image = image.sharpen({ sigma: 0.6 });

  // sharp drops metadata (EXIF location, phone model) unless told to keep it.
  const pixels = await image.png({ compressionLevel: 0 }).toBuffer();
  for (const [side, quality] of [
    [FINAL_SIDE, 86],
    [FINAL_SIDE, 80],
    [1600, 80],
  ] as const) {
    const photo = await sharp(pixels)
      .resize(side, side, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    if (photo.data.length <= MAX_UPLOAD_BYTES) {
      const thumb = await sharp(photo.data)
        .resize(THUMB_SIDE, THUMB_SIDE, { fit: 'inside' })
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer();
      return { photo: photo.data, thumb, width: photo.info.width, height: photo.info.height };
    }
  }
  throw new Error(`${input} is still larger than ${MAX_UPLOAD_BYTES} bytes after resizing.`);
}

/** Renders edits.json into final/NN.jpg, each with an NN-thumb.jpg. */
async function render(folderArgument: string | undefined) {
  const folder = await folderFrom(folderArgument);
  const edits = editsSchema.parse(
    JSON.parse(await readFile(path.join(folder, 'edits.json'), 'utf8')),
  );
  const output = path.join(folder, 'final');
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });

  for (const [index, edit] of edits.photos.entries()) {
    const result = await renderPhoto(await sourcePath(folder, edit.source), edit);
    const name = number(index + 1);
    await writeFile(path.join(output, `${name}.jpg`), result.photo);
    await writeFile(path.join(output, `${name}-thumb.jpg`), result.thumb);
    console.log(
      `final/${name}.jpg  ${result.width}×${result.height}  ${Math.round(result.photo.length / 1024)} KB`,
    );
  }
}

/** Uploads final/*.jpg (replacing the previous set) and listing.json. */
async function push(folderArgument: string | undefined) {
  const folder = await folderFrom(folderArgument);
  const item = JSON.parse(await readFile(path.join(folder, 'item.json'), 'utf8')) as AgentItem;
  const listing = listingSchema.parse(
    JSON.parse(await readFile(path.join(folder, 'listing.json'), 'utf8')),
  );
  if (typeof item.sourceVersion !== 'string') {
    throw new Error('item.json is from an older pull: pull the item again.');
  }
  const source = `?source=${encodeURIComponent(item.sourceVersion)}`;
  const progress = { oldPhotosGone: false, photosDone: false };

  try {
    await pushPhotos(folder, item, source, progress);
    progress.photosDone = !options['no-photos'];
    await pushListing(folder, item, listing, source);
  } catch (error) {
    if (!(error instanceof ChangedError)) throw error;
    const saved = progress.photosDone
      ? 'the new photos are in, the listing was not saved'
      : progress.oldPhotosGone
        ? 'only some of the new photos are in and the listing was not saved'
        : 'so nothing was saved';
    console.error(
      `#${item.id} changed in the app after the pull, ${saved}. Pull and process it again.`,
    );
    process.exitCode = 1;
  }
}

async function pushPhotos(
  folder: string,
  item: AgentItem,
  source: string,
  progress: { oldPhotosGone: boolean },
) {
  if (options['no-photos']) return;
  const names = await filesIn(path.join(folder, 'final'), /^\d+\.jpg$/);
  if (names.length === 0)
    throw new Error('No final photos: run render first, or pass --no-photos.');
  const edits = editsSchema.parse(
    JSON.parse(await readFile(path.join(folder, 'edits.json'), 'utf8')),
  );
  if (names.length !== edits.photos.length) {
    throw new Error(
      `final/ has ${names.length} photos and edits.json ${edits.photos.length}: render again.`,
    );
  }
  // Every file is read before the old set is deleted, so a missing one can't leave it half gone.
  const photos = await Promise.all(
    names.map(async (name) => ({
      name,
      photo: await readFile(path.join(folder, 'final', name)),
      thumb: await readFile(path.join(folder, 'final', name.replace('.jpg', '-thumb.jpg'))),
    })),
  );

  await api(`/api/agent/items/${item.id}/final-photos${source}`, { method: 'DELETE' });
  progress.oldPhotosGone = true;
  for (const [index, { name, photo, thumb }] of photos.entries()) {
    const form = new FormData();
    form.append('photo', new Blob([photo], { type: 'image/jpeg' }), name);
    form.append('thumb', new Blob([thumb], { type: 'image/jpeg' }), `thumb-${name}`);
    try {
      await api(`/api/agent/items/${item.id}/final-photos${source}`, {
        method: 'POST',
        body: form,
      });
    } catch (error) {
      if (!(error instanceof ChangedError)) {
        console.error(`Stopped at photo ${index + 1} of ${photos.length}: push again once fixed.`);
      }
      throw error;
    }
  }
  console.log(`Uploaded ${photos.length} photos.`);
}

/** Listing last: it marks the item READY, so it never shows half-finished. */
async function pushListing(
  folder: string,
  item: AgentItem,
  listing: z.infer<typeof listingSchema>,
  source: string,
) {
  const response = await api(`/api/agent/items/${item.id}/listing${source}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(listing),
  });
  const result = (await response.json()) as { sourceVersion: string };
  // The new listing changes the fingerprint: a second push from this folder (e.g. --no-photos)
  // must send the new one.
  await writeFile(
    path.join(folder, 'item.json'),
    JSON.stringify({ ...item, sourceVersion: result.sourceVersion }, null, 2) + '\n',
  );
  console.log(`#${item.id} is ready: ${listing.title}`);
}

type BackupPhoto = {
  id: string;
  size: number;
  thumbSize: number;
  freedAt: string | null;
  extension: string;
  thumbExtension: string;
};
type BackupData = { items: { id: number; photos: BackupPhoto[] }[] };

/** The file is there and complete. Size 0 means unknown: thumbnails saved before sizes were kept. */
async function isSaved(file: string, size: number) {
  if (!existsSync(file)) return false;
  return size === 0 || (await stat(file)).size === size;
}

/** Writes next to the file and renames it, so an interrupted download never looks finished. */
async function download(pathname: string, file: string) {
  const response = await api(pathname);
  await writeFile(`${file}.part`, Buffer.from(await response.arrayBuffer()));
  await rename(`${file}.part`, file);
}

/**
 * Saves data-<stamp>.json and photos/<item>/<photo>.* under backups/<app>/, skipping files already
 * there. Saved photos are then marked, which lets "free space" delete their full size.
 */
async function backup() {
  const data = (await (await api('/api/agent/backup')).json()) as BackupData;
  const stamp = new Date().toISOString().slice(0, 16).replace(':', '-');
  await mkdir(BACKUP_DIR, { recursive: true });
  await writeFile(
    path.join(BACKUP_DIR, `data-${stamp}.json`),
    JSON.stringify(data, null, 2) + '\n',
  );

  const saved: string[] = [];
  let fetched = 0;
  for (const item of data.items) {
    const folder = path.join(BACKUP_DIR, 'photos', safe(item.id));
    await mkdir(folder, { recursive: true });
    for (const photo of item.photos) {
      const id = safe(photo.id);
      const full = path.join(folder, `${id}.${safe(photo.extension)}`);
      const thumb = path.join(folder, `${id}-thumb.${safe(photo.thumbExtension)}`);
      if (!(await isSaved(thumb, photo.thumbSize))) {
        await download(`/api/agent/photos/${id}?size=thumb`, thumb);
        fetched++;
      }
      if (!photo.freedAt && !(await isSaved(full, photo.size))) {
        await download(`/api/agent/photos/${id}`, full);
        fetched++;
      }
      if (await isSaved(full, photo.size)) saved.push(id);
    }
  }

  // Batches stay under the API's 5000-id limit.
  let marked = 0;
  for (let start = 0; start < saved.length; start += 1000) {
    const response = await api('/api/agent/backup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ photoIds: saved.slice(start, start + 1000) }),
    });
    marked += ((await response.json()) as { marked: number }).marked;
  }

  const photos = data.items.reduce((sum, item) => sum + item.photos.length, 0);
  console.log(
    `Backed up ${data.items.length} items and ${photos} photos to ${path.relative(process.cwd(), BACKUP_DIR)} (${fetched} new files, ${marked} newly marked).`,
  );
}

async function folderFrom(argument: string | undefined) {
  const example = path.relative(process.cwd(), path.join(WORK_DIR, '12-columbia-jakna'));
  if (!argument) throw new Error(`Give the item folder, e.g. ${example}.`);
  const folder = path.resolve(argument);
  if (!existsSync(path.join(folder, 'item.json'))) throw new Error(`${folder} has no item.json.`);
  // Pushing a local item to the deployed app (or back) would overwrite a different item.
  if (path.relative(WORK_DIR, path.dirname(folder)) !== '') {
    throw new Error(`${folder} doesn't belong to ${BASE_URL}. Use the --env file of its app.`);
  }
  return folder;
}

const commands: Record<string, (argument?: string) => Promise<void>> = {
  list,
  pull,
  render,
  push,
  backup,
};
const [command, argument] = positionals;

if (command && command in commands) {
  commands[command](argument).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
} else if (process.argv[1]?.endsWith('agent.ts')) {
  console.log(
    'Usage: npm run agent -- <list | pull | render <folder> | push <folder> | backup> [options]',
  );
  process.exitCode = command ? 1 : 0;
}
