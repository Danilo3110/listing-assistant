import { describe, expect, it, vi } from 'vitest';
import { createLimiter } from './prepare-photo';

vi.mock('@vercel/blob/client', () => ({ upload: vi.fn() }));

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('createLimiter', () => {
  it('runs at most the given number of tasks at once, the rest in order', async () => {
    const limit = createLimiter(2);
    const tasks = [deferred(), deferred(), deferred(), deferred()];
    const started: number[] = [];
    const runs = tasks.map((task, index) =>
      limit(async () => {
        started.push(index);
        await task.promise;
        return index;
      }),
    );

    await tick();
    expect(started).toEqual([0, 1]);

    tasks[1].resolve();
    await tick();
    expect(started).toEqual([0, 1, 2]);

    tasks[0].resolve();
    tasks[2].resolve();
    tasks[3].resolve();
    expect(await Promise.all(runs)).toEqual([0, 1, 2, 3]);
  });

  it('frees the slot of a task that fails', async () => {
    const limit = createLimiter(1);
    const failing = deferred();
    const first = limit(() => failing.promise);
    const second = limit(async () => 'next');

    failing.reject(new Error('upload failed'));
    await expect(first).rejects.toThrow('upload failed');
    expect(await second).toBe('next');
    expect(await limit(async () => 'still free')).toBe('still free');
  });
});
