import type { Metadata, Viewport } from 'next';
import { ToastProvider } from '@/components/Toaster';
import { I18nProvider } from '@/i18n/client';
import { getI18n, getTheme } from '@/i18n/server';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { fontVariables } from './fonts';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  const title = `${SITE_NAME} – ${m.meta.title}`;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s · ${SITE_NAME}` },
    description: m.meta.description,
    applicationName: SITE_NAME,
    // The image is opengraph-image.tsx in this folder.
    openGraph: { type: 'website', siteName: SITE_NAME, title, description: m.meta.description },
    twitter: { card: 'summary_large_image' },
    // Icons and the manifest come from Next.js file conventions in this folder.
    appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: 'default' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f3ef' },
    { media: '(prefers-color-scheme: dark)', color: '#101412' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const [{ locale, m }, theme] = await Promise.all([getI18n(), getTheme()]);
  return (
    <html
      lang={locale}
      data-theme={theme === 'system' ? undefined : theme}
      className={fontVariables}
    >
      <body className="min-h-svh font-sans antialiased">
        <I18nProvider locale={locale} messages={m}>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
