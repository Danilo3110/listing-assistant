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

  it('lets a signed-in owner through and skips the sign-in page for them', () => {
    expect(visit('/items/3', SESSION)).toBeUndefined();
    expect(visit('/login', SESSION)?.headers.get('location')).toBe('http://localhost/items');
  });

  it('shows the sign-in page to visitors', () => {
    expect(visit('/login')).toBeUndefined();
  });
});
