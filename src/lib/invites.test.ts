import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { claimInvite, expiresAt, findInvite, isToken, newToken, tokenId } from './invites';

vi.mock('./db', () => ({ db: { invite: { findUnique: vi.fn(), updateMany: vi.fn() } } }));

const findUnique = vi.mocked(db.invite.findUnique);
const NOW = new Date('2026-12-05T12:00:00Z');

beforeEach(() => vi.clearAllMocks());

describe('tokens', () => {
  it('are random and URL-safe, and only their SHA-256 is stored', () => {
    const token = newToken();
    expect(isToken(token)).toBe(true);
    expect(newToken()).not.toBe(token);
    expect(tokenId(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(tokenId(token)).not.toContain(token);
  });

  it('refuses anything that isn’t a token before looking it up', async () => {
    expect(isToken('../../etc')).toBe(false);
    expect(await findInvite('short', 'SIGNUP', NOW)).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });
});

describe('expiresAt', () => {
  it('gives invitations 7 days and new-password links 24 hours', () => {
    expect(expiresAt('SIGNUP', NOW).toISOString()).toBe('2026-12-12T12:00:00.000Z');
    expect(expiresAt('RESET', NOW).toISOString()).toBe('2026-12-06T12:00:00.000Z');
  });
});

describe('findInvite', () => {
  const token = newToken();
  const invite = (overrides: object) => ({
    id: tokenId(token),
    kind: 'SIGNUP',
    expiresAt: new Date('2026-12-10T00:00:00Z'),
    usedAt: null,
    user: null,
    ...overrides,
  });

  it('returns a good link', async () => {
    findUnique.mockResolvedValue(invite({}) as never);
    expect(await findInvite(token, 'SIGNUP', NOW)).toMatchObject({ id: tokenId(token) });
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: tokenId(token) } }),
    );
  });

  it('refuses a used, expired or different kind of link', async () => {
    findUnique.mockResolvedValue(invite({ usedAt: NOW }) as never);
    expect(await findInvite(token, 'SIGNUP', NOW)).toBeNull();
    findUnique.mockResolvedValue(invite({ expiresAt: NOW }) as never);
    expect(await findInvite(token, 'SIGNUP', NOW)).toBeNull();
    findUnique.mockResolvedValue(invite({}) as never);
    expect(await findInvite(token, 'RESET', NOW)).toBeNull();
  });
});

describe('claimInvite', () => {
  it('lets only one request use a link', async () => {
    vi.mocked(db.invite.updateMany).mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({
      count: 0,
    });
    expect(await claimInvite('id', NOW)).toBe(true);
    expect(await claimInvite('id', NOW)).toBe(false);
    expect(db.invite.updateMany).toHaveBeenCalledWith({
      where: { id: 'id', usedAt: null, expiresAt: { gt: NOW } },
      data: { usedAt: NOW },
    });
  });
});
