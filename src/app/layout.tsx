import type { Metadata, Viewport } from 'next';
import { I18nProvider } from '@/i18n/client';
import { getI18n, getTheme } from '@/i18n/server';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { fontVariables } from './fonts';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${SITE_NAME} – ${m.meta.title}`, template: `%s · ${SITE_NAME}` },
    description: m.meta.description,
    applicationName: SITE_NAME,
    // The icons and the manifest come from icon.svg, favicon.ico, apple-icon.png and manifest.ts.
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
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
