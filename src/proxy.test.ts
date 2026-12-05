import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { isPrivatePath, proxy } from './proxy';

const SESSION = 'better-auth.session_token=token.signature';

function visit(pathname: string, cookie?: string) {
  return proxy(
    new NextRequest(`http://localhost${pathname}`, { headers: cookie ? { cookie } : {} }),
  );
}

describe('isPrivatePath', () => {
  it('covers the owner’s pages and nothing that only starts with the same letters', () => {
    expect(isPrivatePath('/items')).toBe(true);
    expect(isPrivatePath('/items/12/edit')).toBe(true);
    expect(isPrivatePath('/settings')).toBe(true);
    expect(isPrivatePath('/analytics')).toBe(true);
    expect(isPrivatePath('/users')).toBe(true);
    expect(isPrivatePath('/admin/storage')).toBe(true);
    expect(isPrivatePath('/join/abc')).toBe(false);
    expect(isPrivatePath('/reset/abc')).toBe(false);
    expect(isPrivatePath('/itemsx')).toBe(false);
    expect(isPrivatePath('/')).toBe(false);
  });
});

describe('proxy', () => {
  it('sends visitors without a session to the sign-in page', () => {
    expect(visit('/items/3')?.headers.get('location')).toBe('http://localhost/login');
  });

  it('lets a request with a session cookie through, for the page to check', () => {
    expect(visit('/items/3', SESSION)).toBeUndefined();
  });

  it('leaves the sign-in page alone, so a stale cookie can’t loop between it and the items', () => {
    expect(visit('/login', SESSION)).toBeUndefined();
    expect(visit('/login')).toBeUndefined();
  });
});
