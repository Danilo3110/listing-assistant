/**
 * The processing side of the app. The AI agent runs it in a chat when the owner writes "obradi":
 * it downloads the items that wait for a listing, edits the photos and uploads the result.
 * The full workflow is in docs/PROCESSING.md.
 *
 *   npm run agent -- list [--status all]
 *   npm run agent -- pull [--status WAITING] [--id 12]
 *   npm run agent -- render work/127.0.0.1-5186/12-columbia-jakna
 *   npm run agent -- push work/127.0.0.1-5186/12-columbia-jakna [--no-photos]
 *
 * Reads AGENT_BASE_URL and AGENT_TOKEN from .env, or from the file given with --env
 * (for example .env.agent, which points at the deployed app).
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { z } from 'zod';
import { listingSchema } from '../src/lib/agent';
import { slugify } from '../src/lib/format';
import { keptArea } from '../src/lib/photo-edit';

/** Long side of an edited listing photo. Plenty for the site, small enough to upload quickly. */
const FINAL_SIDE = 2400;
const PREVIEW_SIDE = 1600;
const THUMB_SIDE = 480;
/** Vercel functions accept 4.5 MB per request: the photo, its thumbnail and the form around them. */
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
/**
 * One folder per app, e.g. work/oglas-studio.vercel.app and work/127.0.0.1-5186. Item ids start
 * at 1 in every database, so the local and the deployed item 1 must not share a folder.
 */
const WORK_DIR = path.resolve('work', new URL(BASE_URL).host.replace(/[^a-z0-9.-]/gi, '-'));

// --- API -------------------------------------------------------------------------------------

async function api(pathname: string, init: RequestInit = {}) {
  if (TOKEN.length < 32) throw new Error('AGENT_TOKEN is missing or shorter than 32 characters.');
  const response = await fetch(new URL(pathname, BASE_URL), {
    ...init,
    headers: { authorization: `Bearer ${TOKEN}`, ...init.headers },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `${init.method ?? 'GET'} ${pathname} → ${response.status} ${body.slice(0, 500)}`,
    );
  }
  return response;
}

type AgentPhoto = { id: string; position: number; width: number; height: number; url: string };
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

// --- Folders ---------------------------------------------------------------------------------

/** work/12-columbia-jakna. An existing folder of the item is reused even if the name changed. */
async function itemFolder(item: AgentItem) {
  await mkdir(WORK_DIR, { recursive: true });
  const existing = (await readdir(WORK_DIR)).find((name) => name.startsWith(`${item.id}-`));
  return path.join(WORK_DIR, existing ?? `${item.id}-${slugify(item.name ?? '', 'stvar')}`);
}

const number = (position: number) => String(position).padStart(2, '0');

function extensionOf(contentType: string | null) {
  if (contentType?.includes('png')) return 'png';
  if (contentType?.includes('webp')) return 'webp';
  return 'jpg';
}

async function filesIn(folder: string, pattern: RegExp) {
  if (!existsSync(folder)) return [];
  return (await readdir(folder)).filter((name) => pattern.test(name)).sort();
}

// --- Commands --------------------------------------------------------------------------------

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

/**
 * Downloads each item: item.json with everything the owner entered, the original photos in their
 * order (original/01.jpg …) and smaller copies to look at (preview/01.jpg …).
 */
async function pull() {
  // One item by id is pulled whatever its status, for example to process it again.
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

/** One listing photo, in the order they should appear. The first is the cover. */
const photoEditSchema = z.object({
  /** Number of an original (1 = original/01.*), or a file path inside the item folder. */
  source: z.union([z.int().min(1), z.string().min(1)]),
  /** Quarter turns clockwise, for a photo saved sideways. */
  turn: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
  /** Straightening in degrees, clockwise. Corners that would show background are cut off. */
  rotate: z.number().min(-10).max(10).optional(),
  /** Share of the width or height cut from each side, after straightening. */
  crop: z
    .object({ left: fraction, top: fraction, right: fraction, bottom: fraction })
    .partial()
    .optional(),
  brightness: z.number().min(0.6).max(1.5).optional(),
  contrast: z.number().min(0.6).max(1.5).optional(),
  saturation: z.number().min(0).max(1.6).optional(),
  sharpen: z.boolean().optional(),
});
const editsSchema = z.object({ photos: z.array(photoEditSchema).min(1).max(12) });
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
  // Orientation, quarter turns and straightening happen first, on uncompressed pixels.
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

  // The straightened area without empty corners, then the crop asked for.
  const area = keptArea(raw, { width, height }, angle, edit.crop);

  const contrast = edit.contrast ?? 1;
  let image = sharp(turned.data, { raw })
    .extract(area)
    .modulate({ brightness: edit.brightness ?? 1, saturation: edit.saturation ?? 1 })
    .linear(contrast, 128 * (1 - contrast));
  if (edit.sharpen) image = image.sharpen({ sigma: 0.6 });

  // Metadata (EXIF with location, the phone model …) is not copied to the output.
  const pixels = await image.png({ compressionLevel: 0 }).toBuffer();
  for (const [side, quality] of [
    [FINAL_SIDE, 90],
    [FINAL_SIDE, 84],
    [2000, 84],
    [1600, 82],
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

/** Writes final/01.jpg … from edits.json, with a thumbnail next to each one. */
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

  if (!options['no-photos']) {
    const photos = await filesIn(path.join(folder, 'final'), /^\d+\.jpg$/);
    if (photos.length === 0)
      throw new Error('No final photos: run render first, or pass --no-photos.');

    await api(`/api/agent/items/${item.id}/final-photos`, { method: 'DELETE' });
    for (const name of photos) {
      const form = new FormData();
      const photo = await readFile(path.join(folder, 'final', name));
      const thumb = await readFile(path.join(folder, 'final', name.replace('.jpg', '-thumb.jpg')));
      form.append('photo', new Blob([photo], { type: 'image/jpeg' }), name);
      form.append('thumb', new Blob([thumb], { type: 'image/jpeg' }), `thumb-${name}`);
      await api(`/api/agent/items/${item.id}/final-photos`, { method: 'POST', body: form });
    }
    console.log(`Uploaded ${photos.length} photos.`);
  }

  // The listing goes last: it marks the item ready, so it never shows up half-finished.
  await api(`/api/agent/items/${item.id}/listing`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(listing),
  });
  console.log(`#${item.id} is ready: ${listing.title}`);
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

// --- Entry -----------------------------------------------------------------------------------

const commands: Record<string, (argument?: string) => Promise<void>> = { list, pull, render, push };
const [command, argument] = positionals;

if (command && command in commands) {
  commands[command](argument).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
} else if (process.argv[1]?.endsWith('agent.ts')) {
  console.log('Usage: npm run agent -- <list | pull | render <folder> | push <folder>> [options]');
  process.exitCode = command ? 1 : 0;
}
