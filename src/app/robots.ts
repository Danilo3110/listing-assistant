import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { PRIVATE_PATHS } from '@/proxy';

// Only the home page is meant for search results. The rest is behind a login or a one-time link.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [...PRIVATE_PATHS, '/api/', '/join/', '/reset/', '/login/code'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
