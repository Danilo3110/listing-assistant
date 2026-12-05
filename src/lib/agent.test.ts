import { describe, expect, it } from 'vitest';
import { isAgentRequest, listingSchema } from './agent';

const TOKEN = 'test-token-0123456789abcdef0123456789';

const request = (authorization?: string) =>
  new Request('http://localhost/api/agent/items', {
    headers: authorization ? { authorization } : {},
  });

describe('isAgentRequest', () => {
  it('accepts the configured bearer token', () => {
    expect(isAgentRequest(request(`Bearer ${TOKEN}`), TOKEN)).toBe(true);
  });

  it('refuses a missing, wrong or malformed token', () => {
    expect(isAgentRequest(request(), TOKEN)).toBe(false);
    expect(isAgentRequest(request(`Bearer ${TOKEN}x`), TOKEN)).toBe(false);
    expect(isAgentRequest(request(TOKEN), TOKEN)).toBe(false);
    expect(isAgentRequest(request(`Basic ${TOKEN}`), TOKEN)).toBe(false);
  });

  it('stays closed when the server has no token or a short one', () => {
    expect(isAgentRequest(request('Bearer short'), 'short')).toBe(false);
    expect(isAgentRequest(request('Bearer '), '')).toBe(false);
    expect(isAgentRequest(request(`Bearer ${TOKEN}`), undefined)).toBe(false);
  });
});

describe('listingSchema', () => {
  const listing = {
    title: 'Columbia zimska jakna, XL, nova',
    description: 'Nova jakna sa etiketom, topla i vodootporna.',
    price: 8500,
  };

  it('fills in the optional parts', () => {
    expect(listingSchema.parse(listing)).toEqual({ ...listing, comparables: [] });
  });

  it('accepts comparable listings and the product page', () => {
    const parsed = listingSchema.parse({
      ...listing,
      comparables: [
        { title: 'Columbia jakna L', price: 7000, url: 'https://www.kupujemprodajem.com/1' },
      ],
      productUrl: 'https://www.columbia.com/p/1',
      kpCategory: 'Odeća | Muška › Jakne i šuškavci',
    });
    expect(parsed.comparables).toHaveLength(1);
    expect(parsed.kpCategory).toBe('Odeća | Muška › Jakne i šuškavci');
  });

  it('refuses prices that are not whole dinars and links that are not web pages', () => {
    expect(listingSchema.safeParse({ ...listing, price: 8500.5 }).success).toBe(false);
    expect(listingSchema.safeParse({ ...listing, price: 0 }).success).toBe(false);
    expect(listingSchema.safeParse({ ...listing, productUrl: 'javascript:alert(1)' }).success).toBe(
      false,
    );
  });
});
