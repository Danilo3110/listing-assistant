import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import {
  clearSignInFailures,
  clientIp,
  isSignInLocked,
  recordSignInFailure,
} from './sign-in-limit';

vi.mock('./db', () => ({
  db: {
    $transaction: vi.fn(),
    signInFailure: { count: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
  },
}));

const count = vi.mocked(db.signInFailure.count);
const now = new Date('2026-12-05T12:00:00Z');
const windowStart = new Date('2026-12-05T11:45:00Z');

/** Wrong passwords in the last 15 minutes: for this email from this address, from this address, for this email. */
function failures(emailAndIp: number, ip: number, email: number) {
  count.mockResolvedValueOnce(emailAndIp).mockResolvedValueOnce(ip).mockResolvedValueOnce(email);
}

beforeEach(() => vi.clearAllMocks());

describe('clientIp', () => {
  it('takes the address Vercel sets, then the first forwarded one', () => {
    const both = new Headers({ 'x-real-ip': '1.2.3.4', 'x-forwarded-for': '5.6.7.8' });
    expect(clientIp(both)).toBe('1.2.3.4');
    expect(clientIp(new Headers({ 'x-forwarded-for': '5.6.7.8, 10.0.0.1' }))).toBe('5.6.7.8');
    expect(clientIp(new Headers())).toBe('local');
  });
});

describe('isSignInLocked', () => {
  it('stops one address after five wrong passwords for the same account', async () => {
    failures(4, 4, 4);
    expect(await isSignInLocked('owner@example.test', '1.2.3.4', now)).toBe(false);
    failures(5, 5, 5);
    expect(await isSignInLocked('owner@example.test', '1.2.3.4', now)).toBe(true);
  });

  it('stops an address that tries many accounts', async () => {
    failures(0, 20, 0);
    expect(await isSignInLocked('someone@example.test', '1.2.3.4', now)).toBe(true);
  });

  it('lets the owner in from a new address unless many addresses are guessing', async () => {
    failures(0, 0, 49);
    expect(await isSignInLocked('owner@example.test', '9.9.9.9', now)).toBe(false);
    failures(0, 0, 50);
    expect(await isSignInLocked('owner@example.test', '9.9.9.9', now)).toBe(true);
  });

  it('counts only the last 15 minutes', async () => {
    failures(0, 0, 0);
    await isSignInLocked('owner@example.test', '1.2.3.4', now);
    expect(count).toHaveBeenCalledWith({
      where: { email: 'owner@example.test', ip: '1.2.3.4', createdAt: { gte: windowStart } },
    });
  });
});

describe('recordSignInFailure and clearSignInFailures', () => {
  it('saves the failure and drops the ones too old to count', async () => {
    await recordSignInFailure('owner@example.test', '1.2.3.4', now);
    expect(db.signInFailure.create).toHaveBeenCalledWith({
      data: { email: 'owner@example.test', ip: '1.2.3.4', createdAt: now },
    });
    expect(db.signInFailure.deleteMany).toHaveBeenCalledWith({
      where: { createdAt: { lt: windowStart } },
    });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });

  it('forgets an account’s failures after it signs in', async () => {
    await clearSignInFailures('owner@example.test');
    expect(db.signInFailure.deleteMany).toHaveBeenCalledWith({
      where: { email: 'owner@example.test' },
    });
  });
});
