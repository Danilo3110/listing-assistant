import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { resetDemoIfDue } from './demo-reset';

vi.mock('better-auth/crypto', () => ({ hashPassword: vi.fn(async () => 'hash') }));
vi.mock('./db', () => ({
  db: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() },
    account: { updateMany: vi.fn() },
    item: { findMany: vi.fn(async () => []), deleteMany: vi.fn(), create: vi.fn() },
    settings: { upsert: vi.fn() },
  },
}));
// The sample photos are already in storage, so the reset only touches the database.
vi.mock('./storage', () => ({
  getStorage: () => ({ size: vi.fn(async () => 1), remove: vi.fn() }),
}));

const findUser = vi.mocked(db.user.findUnique);
const lockedUser = vi.mocked(db.user.findUniqueOrThrow);
/** The row lock: interactive transactions get the mocked client plus this. */
const queryRaw = vi.fn();

const now = new Date('2026-12-07T10:00:00Z');
const yesterday = new Date('2026-12-06T10:00:00Z');

/** The visit's own read, then the demo user lookup inside the reset. */
function visit(role: string, demoResetAt: Date | null) {
  findUser
    .mockReset()
    .mockResolvedValueOnce({ role, demoResetAt } as never)
    .mockResolvedValueOnce({ id: 'demo', role: 'demo' } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.$transaction).mockImplementation((async (run: unknown) =>
    typeof run === 'function' ? run({ ...db, $queryRaw: queryRaw }) : run) as never);
});

describe('resetDemoIfDue', () => {
  it('leaves a demo that was already reset today alone', async () => {
    visit('demo', new Date('2026-12-07T06:00:00Z'));
    await resetDemoIfDue('demo', 'http://localhost', now);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('never resets an account that is not the demo', async () => {
    visit('owner', null);
    await resetDemoIfDue('owner', 'http://localhost', now);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('puts the samples back on the first visit of a new day', async () => {
    visit('demo', yesterday);
    lockedUser.mockResolvedValue({ demoResetAt: yesterday } as never);
    await resetDemoIfDue('demo', 'http://localhost', now);

    expect(queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      lockedUser.mock.invocationCallOrder[0],
    );
    expect(db.item.deleteMany).toHaveBeenCalledWith({ where: { userId: 'demo' } });
    expect(db.item.create).toHaveBeenCalled();
    expect(db.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ demoResetAt: now }) }),
    );
  });

  it('dates each sample listing after its item was added and before it was posted', async () => {
    visit('demo', yesterday);
    lockedUser.mockResolvedValue({ demoResetAt: yesterday } as never);
    await resetDemoIfDue('demo', 'http://localhost', now);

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

  it('waits for a reset already running and then changes nothing', async () => {
    // Read before the other visit committed, so it looked due; under the lock it's done.
    visit('demo', yesterday);
    lockedUser.mockResolvedValue({ demoResetAt: now } as never);
    await resetDemoIfDue('demo', 'http://localhost', now);

    expect(queryRaw).toHaveBeenCalled();
    expect(db.item.deleteMany).not.toHaveBeenCalled();
    expect(db.item.create).not.toHaveBeenCalled();
  });
});
