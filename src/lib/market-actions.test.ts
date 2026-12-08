import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { recordEvent, reprocess, savePosting, undoLastEvent } from './market-actions';

// The real database isn't needed: the tests check what each action decides to save.
vi.mock('./db', () => ({
  db: {
    $transaction: vi.fn(),
    item: { findFirst: vi.fn(), update: vi.fn() },
    itemEvent: { create: vi.fn(), delete: vi.fn() },
    posting: { createMany: vi.fn(), deleteMany: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  },
}));
vi.mock('./session', () => ({ requireUser: vi.fn(async () => ({ id: 'owner', role: 'owner' })) }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('./market', async (original) => ({
  ...(await original<typeof import('./market')>()),
  today: () => new Date('2026-12-05T00:00:00Z'),
}));

const findFirst = vi.mocked(db.item.findFirst);
/** The row lock: interactive transactions get the mocked client plus this. */
const queryRaw = vi.fn();
const itemUpdate = vi.mocked(db.item.update);
const day = (value: string) => new Date(`${value}T00:00:00Z`);

type Stored = { id: number; type: string; date: Date; price: number | null };

function item(status: string, events: Stored[] = [], postings: string[] = []) {
  findFirst.mockResolvedValue({
    id: 1,
    status,
    listingOutdated: false,
    listing: { price: 8000 },
    events,
    postings: postings.map((platform, index) => ({ id: index + 1, platform })),
  } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.$transaction).mockImplementation((async (run: unknown) =>
    typeof run === 'function' ? run({ ...db, $queryRaw: queryRaw }) : run) as never);
  itemUpdate.mockImplementation(((args: unknown) => ({ query: 'item.update', args })) as never);
});

describe('recordEvent', () => {
  it('posts the item and moves it on sale, with the places it’s on', async () => {
    item('READY');
    const result = await recordEvent(1, {
      type: 'POSTED',
      date: '2026-12-01',
      price: '',
      postings: [{ platform: 'KUPUJEMPRODAJEM', url: '' }],
    });
    expect(result).toEqual({ ok: true });
    expect(db.itemEvent.create).toHaveBeenCalledWith({
      data: { itemId: 1, type: 'POSTED', date: day('2026-12-01'), price: 8000, platform: null },
    });
    expect(db.posting.createMany).toHaveBeenCalledWith({
      data: [{ itemId: 1, platform: 'KUPUJEMPRODAJEM', url: null }],
    });
    expect(itemUpdate).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { status: 'POSTED', soldPrice: null, soldAt: null },
    });
  });

  it('records the sale on the item too', async () => {
    item('POSTED', [{ id: 1, type: 'POSTED', date: day('2026-11-20'), price: 8000 }]);
    await recordEvent(1, { type: 'SOLD', date: '2026-12-03', price: '7.000' });
    expect(itemUpdate).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { status: 'SOLD', soldPrice: 7000, soldAt: day('2026-12-03') },
    });
  });

  it('saves nothing when the step is refused', async () => {
    item('SOLD', [{ id: 1, type: 'SOLD', date: day('2026-11-20'), price: 8000 }]);
    expect(await recordEvent(1, { type: 'PRICE', date: '2026-12-03', price: '5000' })).toEqual({
      ok: false,
      error: 'unknown',
    });
    expect(db.itemEvent.create).not.toHaveBeenCalled();
    expect(itemUpdate).not.toHaveBeenCalled();
  });

  it('locks the item before reading its steps, so two tabs can’t record the same one twice', async () => {
    item('POSTED', [{ id: 1, type: 'POSTED', date: day('2026-11-20'), price: 8000 }]);
    await recordEvent(1, { type: 'SOLD', date: '2026-12-03', price: '' });
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      findFirst.mock.invocationCallOrder[0],
    );
  });

  it('saves where a sale came from', async () => {
    item('POSTED', [{ id: 1, type: 'POSTED', date: day('2026-11-20'), price: 8000 }]);
    await recordEvent(1, { type: 'SOLD', date: '2026-12-03', price: '7000', platform: 'FACEBOOK' });
    expect(db.itemEvent.create).toHaveBeenCalledWith({
      data: { itemId: 1, type: 'SOLD', date: day('2026-12-03'), price: 7000, platform: 'FACEBOOK' },
    });
  });

  it('only looks at the signed-in user’s items', async () => {
    findFirst.mockResolvedValue(null);
    await expect(recordEvent(99, { type: 'SOLD', date: '2026-12-01' })).rejects.toThrow();
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 99, userId: 'owner' } }),
    );
  });
});

describe('undoLastEvent', () => {
  it('takes back the sale and puts the item back on sale', async () => {
    item('SOLD', [
      { id: 1, type: 'POSTED', date: day('2026-11-20'), price: 8000 },
      { id: 2, type: 'SOLD', date: day('2026-12-03'), price: 7000 },
    ]);
    await undoLastEvent(1);
    expect(db.itemEvent.delete).toHaveBeenCalledWith({ where: { id: 2 } });
    expect(itemUpdate).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { status: 'POSTED', soldPrice: null, soldAt: null },
    });
  });

  it('removes the places too when the posting itself is taken back', async () => {
    item('POSTED', [{ id: 1, type: 'POSTED', date: day('2026-11-20'), price: 8000 }], ['FACEBOOK']);
    await undoLastEvent(1);
    expect(db.posting.deleteMany).toHaveBeenCalledWith({ where: { itemId: 1 } });
    expect(itemUpdate.mock.calls[0][0].data).toMatchObject({ status: 'READY' });
  });
});

describe('reprocess', () => {
  it('sends only a ready listing back to the queue', async () => {
    item('READY');
    expect(await reprocess(1)).toEqual({ ok: true });
    item('POSTED');
    expect(await reprocess(1)).toEqual({ ok: false, error: 'unknown' });
  });
});

describe('savePosting', () => {
  it('adds a place with its link and refuses a bad link', async () => {
    item('POSTED');
    expect(await savePosting(1, { platform: 'INSTAGRAM', url: 'instagram.com/p/1' })).toEqual({
      ok: true,
    });
    expect(db.posting.create).toHaveBeenCalledWith({
      data: { itemId: 1, platform: 'INSTAGRAM', url: 'https://instagram.com/p/1' },
    });
    expect(await savePosting(1, { platform: 'OTHER', url: 'not a link' })).toEqual({
      ok: false,
      error: 'link',
    });
  });
});
