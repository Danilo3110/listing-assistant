import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LogOut } from 'lucide-react';
import AdminNavLink from '@/components/AdminNavLink';
import DemoBanner from '@/components/DemoBanner';
import Logo from '@/components/Logo';
import { BottomNav, TopNav } from '@/components/NavLinks';
import Preferences from '@/components/Preferences';
import { iconButton } from '@/components/styles';
import { getI18n, getTheme } from '@/i18n/server';
import { signOut } from '@/lib/auth-actions';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// The header renders at once: only the owner's Admin link waits for the session, in Suspense.
// Each page checks the session itself.
export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const [{ m }, theme] = await Promise.all([getI18n(), getTheme()]);
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
        <div className="container flex h-16 items-center justify-between gap-2">
          <Logo href="/items" />
          <TopNav
            admin={
              <Suspense fallback={null}>
                <AdminNavLink place="top" />
              </Suspense>
            }
          />
          <div className="flex items-center gap-1">
            <Preferences theme={theme} />
            <form action={signOut}>
              <button
                type="submit"
                title={m.nav.signOut}
                className={`${iconButton} lg:w-auto lg:gap-2 lg:px-3`}
              >
                <LogOut size={18} aria-hidden="true" />
                <span className="text-[0.9rem] font-bold max-lg:sr-only">{m.nav.signOut}</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      <Suspense fallback={null}>
        <DemoBanner />
      </Suspense>
      <main id="main" className="container pt-6 pb-28 md:pt-8 md:pb-16">
        {children}
      </main>
      <BottomNav
        admin={
          <Suspense fallback={null}>
            <AdminNavLink place="bottom" />
          </Suspense>
        }
      />
    </>
  );
}
