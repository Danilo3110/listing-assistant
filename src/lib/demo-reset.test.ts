import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { resetDemo } from './demo-reset';

vi.mock('better-auth/crypto', () => ({ hashPassword: vi.fn(async () => 'hash') }));
vi.mock('./db', () => ({
  db: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn(), update: vi.fn() },
    account: { updateMany: vi.fn() },
    item: { findMany: vi.fn(async () => []), deleteMany: vi.fn(), create: vi.fn() },
    settings: { upsert: vi.fn() },
  },
}));
// The sample photos are already in storage, so the reset only touches the database.
vi.mock('./storage', () => ({
  getStorage: () => ({ size: vi.fn(async () => 1), remove: vi.fn() }),
}));

/** The row lock: interactive transactions get the mocked client plus this. */
const queryRaw = vi.fn();

const now = new Date('2026-12-07T10:00:00Z');

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.user.findUnique).mockResolvedValue({ id: 'demo', role: 'demo' } as never);
  vi.mocked(db.$transaction).mockImplementation((async (run: unknown) =>
    typeof run === 'function' ? run({ ...db, $queryRaw: queryRaw }) : run) as never);
});

describe('resetDemo', () => {
  it('locks the demo user, then puts the samples back', async () => {
    await resetDemo('http://localhost', now);

    expect(queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(db.item.deleteMany).mock.invocationCallOrder[0],
    );
    expect(db.item.deleteMany).toHaveBeenCalledWith({ where: { userId: 'demo' } });
    expect(db.item.create).toHaveBeenCalled();
    expect(db.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ demoResetAt: now }) }),
    );
  });

  it('refuses when the demo email belongs to a real account', async () => {
    vi.mocked(db.user.findUnique).mockResolvedValue({ id: 'someone', role: 'user' } as never);
    await expect(resetDemo('http://localhost', now)).rejects.toThrow();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('dates each sample listing after its item was added and before it was posted', async () => {
    await resetDemo('http://localhost', now);

    type Sample = {
      createdAt: Date;
      updatedAt: Date;
      listing?: { create: { updatedAt: Date } };
      events: { create: { date: Date }[] };
    };
    const samples = vi
      .mocked(db.item.create)
      .mock.calls.map(([args]) => (args as unknown as { data: Sample }).data);
    expect(samples.some((sample) => sample.listing)).toBe(true);
    for (const { createdAt, updatedAt, listing, events } of samples) {
      expect(updatedAt.getTime()).toBeLessThan(now.getTime());
      if (!listing) continue;
      expect(listing.create.updatedAt.getTime()).toBeGreaterThan(createdAt.getTime());
      const posted = events.create[0]?.date;
      if (posted) expect(listing.create.updatedAt.getTime()).toBeLessThan(posted.getTime());
    }
  });
});
