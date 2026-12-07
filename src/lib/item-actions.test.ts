import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createItem, saveListing, updateItem } from './item-actions';
import { DEMO_NEW_ITEMS } from './demo';
import { DEMO_SAMPLE_COUNT } from './demo-reset';
import { emptyFormValues } from './item';
import { db } from './db';
import { removePhotos } from './photos';
import { requireUser } from './session';
import { savedFrom } from './uploads';

// The real database isn't needed: the tests check what each action decides to save.
// Transactions run on the same mocks, so each mocked query returns a description of itself.
vi.mock('./db', () => ({
  db: {
    $transaction: vi.fn(),
    item: {
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
      count: vi.fn(),
    },
    listing: { upsert: vi.fn() },
    photo: { update: vi.fn(), create: vi.fn() },
  },
}));
vi.mock('./session', () => ({ requireUser: vi.fn(async () => ({ id: 'owner', role: 'owner' })) }));
vi.mock('./photos', () => ({
  removePhotos: vi.fn(),
  PhotoError: class PhotoError extends Error {},
}));
vi.mock('./storage', () => ({ getStorage: vi.fn() }));
vi.mock('./uploads', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./uploads')>()),
  savedFrom: vi.fn(async () => []),
  inspectUploads: vi.fn(async (uploads: { full: string; thumb: string }[]) =>
    uploads.map((upload) => ({
      pathname: upload.full,
      thumbPathname: upload.thumb,
      width: 3000,
      height: 4000,
      size: 2_000_000,
    })),
  ),
  removeStaleUploads: vi.fn(async () => {}),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

const findFirst = vi.mocked(db.item.findFirst);
/** The row lock: interactive transactions get the mocked client plus this. */
const queryRaw = vi.fn();
const findUniqueOrThrow = vi.mocked(db.item.findUniqueOrThrow);
const itemUpdate = vi.mocked(db.item.update);
const upsert = vi.mocked(db.listing.upsert);
const photoUpdate = vi.mocked(db.photo.update);
const photoCreate = vi.mocked(db.photo.create);

type Owned = {
  status: 'WAITING' | 'READY' | 'POSTED' | 'SOLD';
  listing?: boolean;
  outdated?: boolean;
};

function owned({ status, listing = false, outdated = false }: Owned) {
  findFirst.mockResolvedValue({
    id: 1,
    status,
    listingOutdated: outdated,
    listing: listing ? { itemId: 1 } : null,
  } as never);
}

function expectSessionBeforeTransaction() {
  const [transaction] = vi.mocked(db.$transaction).mock.invocationCallOrder;
  expect(transaction).toBeDefined();
  expect(Math.max(...vi.mocked(requireUser).mock.invocationCallOrder)).toBeLessThan(transaction);
}

const upload = (id: string) => ({
  full: `uploads/${id.repeat(32)}-full.jpg`,
  thumb: `uploads/${id.repeat(32)}-thumb.jpg`,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.$transaction).mockImplementation((async (run: unknown) =>
    typeof run === 'function' ? run({ ...db, $queryRaw: queryRaw }) : run) as never);
  itemUpdate.mockImplementation(((args: unknown) => ({ query: 'item.update', args })) as never);
  upsert.mockImplementation(((args: unknown) => ({ query: 'listing.upsert', args })) as never);
  photoUpdate.mockImplementation(((args: unknown) => ({ query: 'photo.update', args })) as never);
  photoCreate.mockImplementation(((args: unknown) => ({ query: 'photo.create', args })) as never);
});

describe('saveListing', () => {
  const values = {
    title: 'Zimska jakna, XL, nova',
    description: 'Nova jakna sa etiketom, nikad nošena.',
    price: '7.500',
    kpCategory: '',
  };

  it('saves the owner’s text, marks it as theirs and makes a waiting item ready', async () => {
    owned({ status: 'WAITING', outdated: true });
    const result = await saveListing(1, values);

    expect(result).toEqual({ ok: true });
    expect(upsert).toHaveBeenCalledWith({
      where: { itemId: 1 },
      create: expect.objectContaining({
        itemId: 1,
        price: 7500,
        kpCategory: null,
        ownerEdited: true,
      }),
      update: expect.objectContaining({ title: values.title, ownerEdited: true }),
    });
    expect(itemUpdate).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { status: 'READY', listingOutdated: false },
    });
  });

  it('keeps a posted item posted', async () => {
    owned({ status: 'POSTED', listing: true });
    await saveListing(1, values);
    expect(itemUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'POSTED', listingOutdated: false } }),
    );
  });

  it('builds on the status read under the lock, not the one from before', async () => {
    // Ready when the page opened, posted from another tab before this save got the lock.
    findFirst
      .mockResolvedValueOnce({
        id: 1,
        status: 'READY',
        listingOutdated: false,
        listing: null,
      } as never)
      .mockResolvedValueOnce({
        id: 1,
        status: 'POSTED',
        listingOutdated: false,
        listing: null,
      } as never);
    await saveListing(1, values);
    expect(queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      findFirst.mock.invocationCallOrder[1],
    );
    expect(itemUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'POSTED', listingOutdated: false } }),
    );
  });

  it('reads the session before the transaction, not while it holds the lock', async () => {
    // A query outside the transaction would wait there for a second connection.
    owned({ status: 'READY', listing: true });
    await saveListing(1, values);
    expectSessionBeforeTransaction();
  });

  it('returns the errors and saves nothing when the text is incomplete', async () => {
    owned({ status: 'WAITING' });
    const result = await saveListing(1, { ...values, description: 'Kratko.' });
    expect(result).toEqual({ ok: false, errors: { description: 'description' } });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an item of someone else', async () => {
    findFirst.mockResolvedValue(null);
    await expect(saveListing(99, values)).rejects.toThrow('Item not found');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 99, userId: 'owner' } }),
    );
  });
});

describe('updateItem', () => {
  const saved = {
    ...emptyFormValues(),
    name: 'Jakna',
    brand: null,
    model: null,
    size: null,
    fit: null,
    condition: null,
    color: null,
    material: null,
    productLink: null,
    purchase: null,
    defects: null,
    notes: null,
    originalPrice: null,
    photos: [
      {
        id: 'p1',
        pathname: 'items/1/original/a-full.jpg',
        thumbPathname: 'items/1/original/a-thumb.jpg',
      },
    ],
  };

  beforeEach(() => {
    findUniqueOrThrow.mockResolvedValue(saved as never);
  });

  it('keeps a finished listing when only the price guidance changes', async () => {
    owned({ status: 'READY', listing: true });
    const values = { ...emptyFormValues(), name: 'Jakna', priceEstimate: '5000', minPrice: '4000' };
    await updateItem(1, values, ['p1'], []);

    const data = itemUpdate.mock.calls[0][0].data;
    expect(data).toMatchObject({ priceEstimate: 5000, minPrice: 4000 });
    expect(data).not.toHaveProperty('status');
  });

  it('sends the listing back to be written when the item itself changes', async () => {
    owned({ status: 'READY', listing: true });
    await updateItem(1, { ...emptyFormValues(), name: 'Jakna Columbia' }, ['p1'], []);
    expect(itemUpdate.mock.calls[0][0].data).toMatchObject({
      status: 'WAITING',
      listingOutdated: true,
    });
    expectSessionBeforeTransaction();
  });

  it('deletes the photos the owner removed and counts new ones as a change', async () => {
    owned({ status: 'READY', listing: true });
    await updateItem(1, { ...emptyFormValues(), name: 'Jakna' }, [], [upload('a'), upload('b')]);
    expect(removePhotos).toHaveBeenCalledWith(saved.photos);
    expect(photoCreate).toHaveBeenCalledTimes(2);
    expect(photoCreate.mock.calls[1][0].data).toMatchObject({
      itemId: 1,
      kind: 'ORIGINAL',
      position: 2,
      pathname: upload('b').full,
    });
    expect(itemUpdate.mock.calls[0][0].data).toMatchObject({ status: 'WAITING' });
  });

  it('refuses an upload already saved on another item', async () => {
    owned({ status: 'READY', listing: true });
    vi.mocked(savedFrom).mockResolvedValueOnce([{ itemId: 2, item: { userId: 'owner' } }] as never);
    expect(await updateItem(1, emptyFormValues(), ['p1'], [upload('a')])).toEqual({
      ok: false,
      photoError: 'badKey',
    });
    expect(itemUpdate).not.toHaveBeenCalled();
  });

  it('refuses photo lists that aren’t what the form sends', async () => {
    owned({ status: 'READY', listing: true });
    for (const [kept, uploads] of [
      ['p1', []],
      [['p1'], [{ full: 'items/1/x.jpg', thumb: 'items/1/y.jpg' }]],
    ]) {
      expect(await updateItem(1, emptyFormValues(), kept as never, uploads as never)).toEqual({
        ok: false,
        photoError: 'badKey',
      });
    }
    expect(removePhotos).not.toHaveBeenCalled();
  });

  it('refuses more photos than a KP ad takes', async () => {
    owned({ status: 'READY', listing: true });
    const many = Array.from({ length: 15 }, (_, index) => upload(String(index % 10)));
    expect(await updateItem(1, emptyFormValues(), ['p1'], many)).toEqual({
      ok: false,
      photoError: 'tooMany',
    });
    expect(itemUpdate).not.toHaveBeenCalled();
  });
});

describe('createItem', () => {
  it('saves the item with its uploaded photos in the order they were added', async () => {
    vi.mocked(db.item.create).mockResolvedValue({ id: 7 } as never);
    const result = await createItem({ ...emptyFormValues(), name: 'Ranac' }, [
      upload('a'),
      upload('b'),
    ]);
    expect(result).toEqual({ ok: true, id: 7 });
    const data = vi.mocked(db.item.create).mock.calls[0][0].data;
    expect(data).toMatchObject({ name: 'Ranac', userId: 'owner' });
    expect(data.photos).toEqual({
      create: [
        expect.objectContaining({ pathname: upload('a').full, kind: 'ORIGINAL', position: 1 }),
        expect.objectContaining({ pathname: upload('b').full, kind: 'ORIGINAL', position: 2 }),
      ],
    });
  });

  it('answers a retried save with the item the first attempt made', async () => {
    vi.mocked(savedFrom).mockResolvedValueOnce([{ itemId: 7, item: { userId: 'owner' } }] as never);
    expect(await createItem({ ...emptyFormValues(), name: 'Ranac' }, [upload('a')])).toEqual({
      ok: true,
      id: 7,
    });
    expect(db.item.create).not.toHaveBeenCalled();
  });

  it('refuses uploads saved by someone else', async () => {
    vi.mocked(savedFrom).mockResolvedValueOnce([
      { itemId: 9, item: { userId: 'stranger' } },
    ] as never);
    expect(await createItem({ ...emptyFormValues(), name: 'Ranac' }, [upload('a')])).toEqual({
      ok: false,
      photoError: 'badKey',
    });
    expect(db.item.create).not.toHaveBeenCalled();
  });

  it('refuses photos from the demo account', async () => {
    const { requireUser } = await import('./session');
    vi.mocked(requireUser).mockResolvedValueOnce({ id: 'demo', role: 'demo' } as never);
    expect(await createItem(emptyFormValues(), [upload('a')])).toEqual({
      ok: false,
      photoError: 'demo',
    });
    expect(db.item.create).not.toHaveBeenCalled();
  });

  it('lets the demo account add a few items besides its samples', async () => {
    const { requireUser } = await import('./session');
    const demo = { id: 'demo', role: 'demo' } as never;
    vi.mocked(requireUser).mockResolvedValueOnce(demo).mockResolvedValueOnce(demo);
    vi.mocked(db.item.create).mockResolvedValue({ id: 30 } as never);
    const values = { ...emptyFormValues(), name: 'Ranac' };

    vi.mocked(db.item.count).mockResolvedValueOnce(DEMO_SAMPLE_COUNT + DEMO_NEW_ITEMS - 1);
    expect(await createItem(values)).toEqual({ ok: true, id: 30 });
    vi.mocked(db.item.count).mockResolvedValueOnce(DEMO_SAMPLE_COUNT + DEMO_NEW_ITEMS);
    expect(await createItem(values)).toEqual({ ok: false, error: 'demoFull' });
    expect(db.item.create).toHaveBeenCalledTimes(1);
  });
});
