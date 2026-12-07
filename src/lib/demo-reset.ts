import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { hashPassword } from 'better-auth/crypto';
import type { Prisma } from '@/generated/prisma/client';
import type { Category, Condition, EventType, Fit, Platform } from '@/generated/prisma/enums';
import { CATEGORIES } from './catalog';
import { db } from './db';
import { DEMO_EMAIL, DEMO_NAME, DEMO_PASSWORD, DEMO_PREFIX } from './demo';
import { dayValue, soldFields, statusFromEvents, today } from './market';
import { getStorage } from './storage';
import { zipPathnames } from './zips';

// Restores the demo account: sample items in every status, with history dated relative to today
// so the analytics always have data. Runs on the first visit each day and on the owner's request.

type Sample = {
  photo: string;
  category: Category;
  name: string;
  size?: string;
  fit?: Fit;
  condition: Condition;
  color?: string;
  material?: string;
  measurements?: Record<string, number>;
  features?: string[];
  defects?: string;
  notes?: string;
  originalPrice?: number;
  priceEstimate?: number;
  minPrice?: number;
  exchange?: boolean;
  /** Days before today it was added. */
  added: number;
  listing?: { title: string; description: string; price: number; priceNote: string };
  /** [type, days before today, price]. */
  events?: [EventType, number, number?][];
  postings?: Platform[];
  /** Also create FINAL (listing) photos. */
  finals?: boolean;
};

const FOOTER = 'Pogledajte i ostale moje oglase, za više komada dajem popust.';

const SAMPLES: Sample[] = [
  {
    photo: 'jacket',
    category: 'JACKET',
    name: 'Zimska jakna, teget',
    size: 'L',
    fit: 'TRUE_TO_SIZE',
    condition: 'WORN_EXCELLENT',
    color: 'teget',
    material: '100% poliester',
    measurements: { chest: 61, shoulders: 49, length: 76, sleeve: 66 },
    features: ['waterproof', 'hood', 'detachableHood'],
    notes: 'Nošena jednu zimu, bez oštećenja.',
    originalPrice: 18990,
    priceEstimate: 8000,
    minPrice: 6500,
    added: 44,
    listing: {
      title: 'Muška zimska jakna, vodootporna, kapuljača, vel. L',
      description:
        'Muška zimska jakna, teget, veličina L. Vodootporna, sa kapuljačom koja se skida.\n\nNošena jednu zimu, bez oštećenja i fleka.\n\nMere: pazuh–pazuh 61 cm, ramena 49 cm, dužina 76 cm, rukav 66 cm. Odgovara za 178–185 cm.\n\nLično preuzimanje u Beogradu ili slanje brzom poštom.',
      price: 8500,
      priceNote: 'Slične jakne su na KP-u od 6.000 do 10.000 din.',
    },
    events: [
      ['POSTED', 40, 8500],
      ['PRICE', 30, 7500],
      ['SOLD', 22, 7000],
    ],
    postings: ['KUPUJEMPRODAJEM'],
    finals: true,
  },
  {
    photo: 'sneakers',
    category: 'SNEAKERS',
    name: 'Patike, koža',
    size: '43',
    fit: 'TRUE_TO_SIZE',
    condition: 'WORN_ONCE_OR_TWICE',
    color: 'narandžasta',
    material: 'koža, tekstil',
    measurements: { insole: 27.5 },
    features: ['originalBox'],
    originalPrice: 12990,
    added: 72,
    listing: {
      title: 'Kožne patike, broj 43, nošene dvaput, sa kutijom',
      description:
        'Kožne patike, broj 43 (gazište 27,5 cm). Nošene dvaput, kao nove.\n\nUz patike ide originalna kutija.\n\nLično preuzimanje u Beogradu ili slanje brzom poštom.',
      price: 6000,
      priceNote: 'Slične patike su od 5.000 do 7.500 din.',
    },
    events: [
      ['POSTED', 70, 6000],
      ['SOLD', 61, 6000],
    ],
    postings: ['KUPUJEMPRODAJEM', 'FACEBOOK'],
    finals: true,
  },
  {
    photo: 'skipants',
    category: 'SKI_PANTS',
    name: 'Ski pantalone',
    size: 'L',
    condition: 'WORN_EXCELLENT',
    color: 'crvena',
    material: 'poliester, membrana',
    measurements: { waist: 44, outseam: 104, inseam: 80 },
    features: ['membrane', 'vents', 'gaiters'],
    originalPrice: 14990,
    added: 125,
    listing: {
      title: 'Ski pantalone sa membranom, vel. L, crvene',
      description:
        'Ski pantalone, veličina L, sa membranom i ventilacijom. Imaju gamašne protiv snega.\n\nMere: struk 44 cm, dužina 104 cm, unutrašnja dužina 80 cm.\n\nLično preuzimanje ili slanje.',
      price: 6500,
      priceNote: 'Polovne ski pantalone su od 4.000 do 8.000 din.',
    },
    events: [
      ['POSTED', 120, 6500],
      ['PRICE', 105, 5800],
      ['SOLD', 98, 5500],
    ],
    postings: ['KUPUJEMPRODAJEM'],
  },
  {
    photo: 'boots',
    category: 'BOOTS',
    name: 'Duboke cipele, nubuk',
    size: '42',
    condition: 'WORN_EXCELLENT',
    color: 'braon',
    material: 'nubuk',
    measurements: { insole: 27, shaftHeight: 18 },
    features: ['waterproof'],
    originalPrice: 16990,
    added: 175,
    listing: {
      title: 'Duboke cipele od nubuka, vodootporne, br. 42',
      description:
        'Duboke cipele od nubuka, broj 42 (gazište 27 cm), vodootporne. Nošene jednu sezonu, đon u odličnom stanju.\n\nLično preuzimanje ili slanje.',
      price: 9500,
      priceNote: 'Slične cipele su od 7.000 do 11.000 din.',
    },
    events: [
      ['POSTED', 170, 9500],
      ['PRICE', 160, 8500],
      ['PAUSED', 150],
      ['RESUMED', 140],
      ['SOLD', 133, 8000],
    ],
    postings: ['KUPUJEMPRODAJEM'],
  },
  {
    photo: 'backpack',
    category: 'BACKPACK',
    name: 'Ranac 13 l',
    condition: 'WORN_EXCELLENT',
    color: 'zelena',
    material: 'najlon',
    measurements: { height: 46, width: 26, depth: 19, volume: 13 },
    features: ['laptopSleeve', 'reflective'],
    priceEstimate: 4500,
    added: 15,
    listing: {
      title: 'Ranac 13 l sa džepom za laptop, zeleni',
      description:
        'Ranac od 13 litara, zeleni, sa džepom za laptop i reflektujućim detaljima.\n\nMere: visina 46 cm, širina 26 cm, dubina 19 cm.\n\nLično preuzimanje ili slanje.',
      price: 4500,
      priceNote: 'Slični rančevi su od 3.500 do 5.500 din.',
    },
    events: [['POSTED', 12, 4500]],
    postings: ['KUPUJEMPRODAJEM', 'FACEBOOK'],
    finals: true,
  },
  {
    photo: 'hoodie',
    category: 'HOODIE',
    name: 'Duks sa kapuljačom, sivi',
    size: 'M',
    fit: 'RUNS_LARGE',
    condition: 'WORN_EXCELLENT',
    color: 'siva',
    material: '80% pamuk, 20% poliester',
    measurements: { chest: 57, length: 70, sleeve: 63 },
    features: ['hood'],
    added: 28,
    exchange: true,
    listing: {
      title: 'Sivi duks sa kapuljačom, vel. M (veći kroj)',
      description:
        'Sivi duks sa kapuljačom i džepom napred, veličina M, kroj je malo veći.\n\nMere: pazuh–pazuh 57 cm, dužina 70 cm, rukav 63 cm.\n\nMoguća zamena.',
      price: 3200,
      priceNote: 'Polovni duksevi su od 2.000 do 3.500 din.',
    },
    events: [
      ['POSTED', 25, 3200],
      ['PRICE', 15, 2800],
      ['PAUSED', 5],
    ],
    postings: ['INSTAGRAM'],
  },
  {
    photo: 'jeans',
    category: 'JEANS',
    name: 'Farmerke, ravne',
    size: '32',
    fit: 'TRUE_TO_SIZE',
    condition: 'WORN_EXCELLENT',
    color: 'plava',
    material: '99% pamuk, 1% elastin',
    measurements: { waist: 41, outseam: 106, inseam: 81, legOpening: 18 },
    added: 6,
    listing: {
      title: 'Muške farmerke, ravan kroj, 32/32, plave',
      description:
        'Muške farmerke ravnog kroja, veličina 32/32, plave.\n\nMere: struk 41 cm, dužina 106 cm, unutrašnja dužina 81 cm.\n\nLično preuzimanje ili slanje.',
      price: 2500,
      priceNote: 'Slične farmerke su od 1.500 do 3.000 din.',
    },
  },
  {
    photo: 'cap',
    category: 'CAP',
    name: 'Kačket',
    size: 'Univerzalna',
    condition: 'NEW_WITHOUT_TAGS',
    color: 'tamnozelena',
    material: '100% pamuk',
    notes: 'Nov, nikad nošen.',
    priceEstimate: 1500,
    added: 1,
  },
];

export const DEMO_SAMPLE_COUNT = SAMPLES.length;

const PHOTO_COUNT = 2;
const DAY_MS = 24 * 60 * 60 * 1000;

function sampleFiles(sample: Sample) {
  return Array.from({ length: PHOTO_COUNT }, (_, index) => `${sample.photo}-${index + 1}`);
}

/** FINAL photos need their own copies: Photo.pathname is unique. */
const finalName = (name: string) => `final-${name}`;

/**
 * Copies public/demo into storage once. On Vercel public/ isn't in the function bundle, so the
 * files are fetched from the site instead.
 */
async function copySamplePhotos(origin: string) {
  const storage = getStorage();
  const last = SAMPLES.at(-1);
  if (last && (await storage.size(`${DEMO_PREFIX}${sampleFiles(last)[1]}-thumb.jpg`)) !== null) {
    return;
  }
  for (const sample of SAMPLES) {
    for (const name of sampleFiles(sample)) {
      for (const part of ['full', 'thumb']) {
        const file = `${name}-${part}.jpg`;
        const bytes = await readFile(path.join(process.cwd(), 'public', 'demo', file)).catch(
          async () => {
            const response = await fetch(`${origin}/demo/${file}`);
            if (!response.ok) throw new Error(`Demo photo missing: ${file}`);
            return Buffer.from(await response.arrayBuffer());
          },
        );
        const data = new Uint8Array(bytes);
        await storage.save(`${DEMO_PREFIX}${file}`, data, 'image/jpeg');
        if (sample.finals) {
          await storage.save(`${DEMO_PREFIX}${finalName(name)}-${part}.jpg`, data, 'image/jpeg');
        }
      }
    }
  }
}

/** Finds or creates the demo user and resets its password to the public one. */
async function demoUser() {
  const password = await hashPassword(DEMO_PASSWORD);
  const existing = await db.user.findUnique({
    where: { email: DEMO_EMAIL },
    select: { id: true, role: true },
  });
  if (existing && existing.role !== 'demo') throw new Error('The demo email belongs to someone.');
  if (existing) {
    await db.account.updateMany({
      where: { userId: existing.id, providerId: 'credential' },
      data: { password },
    });
    return existing.id;
  }
  const id = randomUUID();
  await db.user.create({
    data: {
      id,
      name: DEMO_NAME,
      email: DEMO_EMAIL,
      emailVerified: true,
      role: 'demo',
      accounts: {
        create: { id: randomUUID(), accountId: id, providerId: 'credential', password },
      },
    },
  });
  return id;
}

function photoRows(sample: Sample) {
  const rows: Prisma.PhotoCreateWithoutItemInput[] = [];
  sampleFiles(sample).forEach((name, index) => {
    rows.push({
      kind: 'ORIGINAL',
      position: index + 1,
      pathname: `${DEMO_PREFIX}${name}-full.jpg`,
      thumbPathname: `${DEMO_PREFIX}${name}-thumb.jpg`,
      width: 900,
      height: 1200,
      size: 20_000,
    });
    if (sample.finals) {
      rows.push({
        kind: 'FINAL',
        position: index + 1,
        pathname: `${DEMO_PREFIX}${finalName(name)}-full.jpg`,
        thumbPathname: `${DEMO_PREFIX}${finalName(name)}-thumb.jpg`,
        width: 900,
        height: 1200,
        size: 20_000,
      });
    }
  });
  return rows;
}

/** True when the demo hasn't been reset yet on this Belgrade day. */
function isDue(lastReset: Date | null, now: Date) {
  return !lastReset || dayValue(today(lastReset)) !== dayValue(today(now));
}

/** `ifDue`: skip it when another visit has already reset the demo today. */
export async function resetDemo(origin: string, now = new Date(), { ifDue = false } = {}) {
  const userId = await demoUser();
  await copySamplePhotos(origin);

  // All or nothing, and one at a time: visitors never see a half-built demo, and the owner's
  // "reset now" can't run alongside the nightly reset and double the samples.
  const old = await db.$transaction((tx) => replaceSamples(tx, userId, now, ifDue), {
    maxWait: 10_000,
    timeout: 30_000,
  });
  // The demo can't upload, so its only files of its own are zips. Sample photos stay under demo/.
  if (old) await getStorage().remove(zipPathnames(userId, old));
}

async function replaceSamples(
  tx: Prisma.TransactionClient,
  userId: string,
  now: Date,
  ifDue: boolean,
) {
  const day = today(now);
  const daysAgo = (days: number) => new Date(day.getTime() - days * DAY_MS);
  await tx.$queryRaw`SELECT id FROM "user" WHERE id = ${userId} FOR UPDATE`;
  if (ifDue) {
    const { demoResetAt } = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { demoResetAt: true },
    });
    if (!isDue(demoResetAt, now)) return null;
  }
  const old = await tx.item.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      photos: {
        where: { kind: 'FINAL' },
        orderBy: { position: 'asc' },
        select: { pathname: true },
      },
    },
  });
  await tx.item.deleteMany({ where: { userId } });
  for (const sample of SAMPLES) {
    const events = (sample.events ?? []).map(([type, days, price]) => ({
      type,
      date: daysAgo(days),
      price: price ?? null,
    }));
    const before = sample.listing ? 'READY' : 'WAITING';
    // Otherwise "listing written" and "last changed" would show the time of this reset: the
    // listing comes two hours after the item, the last change with its latest market step.
    const added = new Date(`${dayValue(daysAgo(sample.added))}T09:30:00Z`);
    const written = new Date(added.getTime() + 2 * 60 * 60 * 1000);
    const lastStep = events.at(-1)?.date;
    const changed = lastStep
      ? new Date(`${dayValue(lastStep)}T16:00:00Z`)
      : sample.listing
        ? written
        : added;
    await tx.item.create({
      data: {
        userId,
        name: sample.name,
        category: sample.category,
        size: sample.size ?? null,
        fit: sample.fit ?? null,
        condition: sample.condition,
        color: sample.color ?? null,
        material: sample.material ?? null,
        measurements: sample.measurements ?? {},
        features: sample.features ?? [],
        defects: sample.defects ?? null,
        notes: sample.notes ?? null,
        originalPrice: sample.originalPrice ?? null,
        priceEstimate: sample.priceEstimate ?? null,
        minPrice: sample.minPrice ?? null,
        exchange: sample.exchange ?? false,
        status: statusFromEvents(events, before),
        ...soldFields(events),
        createdAt: added,
        updatedAt: changed,
        photos: { create: photoRows(sample) },
        listing: sample.listing
          ? {
              create: {
                ...sample.listing,
                kpCategory: CATEGORIES[sample.category].kpCategory,
                createdAt: written,
                updatedAt: written,
              },
            }
          : undefined,
        events: { create: events },
        postings: { create: (sample.postings ?? []).map((platform) => ({ platform })) },
      },
    });
  }

  const settings = {
    city: 'Beograd',
    pickup: true,
    shipping: true,
    fitHeight: '178–185 cm',
    fitWeight: '78–88 kg',
    build: '',
    footer: FOOTER,
  };
  await tx.settings.upsert({
    where: { userId },
    create: { userId, ...settings },
    update: settings,
  });
  await tx.user.update({ where: { id: userId }, data: { name: DEMO_NAME, demoResetAt: now } });
  return old;
}

/**
 * Resets on the first visit of a new Belgrade day. A visit that comes while another one resets
 * waits for the lock, then finds the demo already reset and reads the new samples. A failed reset
 * rolls back, so the next visit tries again.
 */
export async function resetDemoIfDue(userId: string, origin: string, now = new Date()) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { role: true, demoResetAt: true },
  });
  if (user?.role !== 'demo' || !isDue(user.demoResetAt, now)) return;
  await resetDemo(origin, now, { ifDue: true });
}
