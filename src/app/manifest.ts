import type { MetadataRoute } from 'next';
import { sr } from '@/i18n/messages/sr';
import { LOGO_COLORS } from '@/lib/logo';
import { SITE_NAME } from '@/lib/site';

// Lets the app be added to a phone's home screen and open without the browser's bars. Opens on
// the items list; visitors without a session land on the sign-in page from there.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: sr.meta.description,
    lang: 'sr',
    start_url: '/items',
    scope: '/',
    display: 'standalone',
    background_color: '#f4f3ef',
    theme_color: LOGO_COLORS.background,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
