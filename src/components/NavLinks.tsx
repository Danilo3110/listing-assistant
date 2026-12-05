'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChartColumn, LayoutGrid, Plus, Settings } from 'lucide-react';
import { useI18n } from '@/i18n/client';

const LINKS = [
  { href: '/items', key: 'items', icon: LayoutGrid },
  { href: '/items/new', key: 'newItem', icon: Plus },
  { href: '/analytics', key: 'analytics', icon: ChartColumn },
  { href: '/settings', key: 'settings', icon: Settings },
] as const;

function isActive(pathname: string, href: string) {
  if (href === '/items') return pathname === '/items' || /^\/items\/\d+/.test(pathname);
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Links in the header on larger screens. */
export function TopNav() {
  const pathname = usePathname();
  const { m } = useI18n();
  return (
    <nav aria-label={m.nav.menu} className="hidden items-center gap-1 md:flex">
      {LINKS.map(({ href, key, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(pathname, href) ? 'page' : undefined}
          className="inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[0.93rem] font-bold text-muted transition hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper"
        >
          <Icon size={17} aria-hidden="true" />
          {m.nav[key]}
        </Link>
      ))}
    </nav>
  );
}

/** A tab bar at the bottom of the screen on phones, where the thumb reaches it. */
export function BottomNav() {
  const pathname = usePathname();
  const { m } = useI18n();
  return (
    <nav
      aria-label={m.nav.menu}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-4">
        {LINKS.map(({ href, key, icon: Icon }) => {
          const isNew = href === '/items/new';
          return (
            <li key={href} className="grid">
              <Link
                href={href}
                aria-current={isActive(pathname, href) ? 'page' : undefined}
                className="flex flex-col items-center justify-center gap-0.5 text-[0.72rem] font-bold text-muted aria-[current=page]:text-primary"
              >
                <span
                  className={
                    isNew
                      ? 'grid size-9 place-items-center rounded-full bg-primary text-on-primary'
                      : 'grid size-7 place-items-center'
                  }
                >
                  <Icon size={isNew ? 20 : 21} aria-hidden="true" />
                </span>
                {m.nav[key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
