'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChartColumn, LayoutGrid, Plus, Settings, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/client';

const LINKS = {
  items: { href: '/items', icon: LayoutGrid },
  newItem: { href: '/items/new', icon: Plus },
  analytics: { href: '/analytics', icon: ChartColumn },
  settings: { href: '/settings', icon: Settings },
  admin: { href: '/admin', icon: ShieldCheck },
} as const;

type LinkKey = keyof typeof LINKS;

/** Everyone's links; Admin comes in separately, for the owner only (AdminNavLink). */
const COMMON: LinkKey[] = ['items', 'newItem', 'analytics', 'settings'];

function isActive(pathname: string, href: string) {
  if (href === '/items') return pathname === '/items' || /^\/items\/\d+/.test(pathname);
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** One menu link, in the top bar (wide screens) or the bottom bar (phones). */
export function NavItem({ name, place }: { name: LinkKey; place: 'top' | 'bottom' }) {
  const pathname = usePathname();
  const { m } = useI18n();
  const { href, icon: Icon } = LINKS[name];
  const current = isActive(pathname, href) ? 'page' : undefined;

  if (place === 'top') {
    return (
      <Link
        href={href}
        aria-current={current}
        className="inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[0.93rem] font-bold text-muted transition hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper"
      >
        <Icon size={17} aria-hidden="true" />
        {m.nav[name]}
      </Link>
    );
  }

  const isNew = name === 'newItem';
  return (
    <li className="grid flex-1">
      <Link
        href={href}
        aria-current={current}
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
        {m.nav[name]}
      </Link>
    </li>
  );
}

export function TopNav({ admin }: { admin?: ReactNode }) {
  const { m } = useI18n();
  return (
    <nav aria-label={m.nav.menu} className="hidden items-center gap-1 md:flex">
      {COMMON.map((name) => (
        <NavItem key={name} name={name} place="top" />
      ))}
      {admin}
    </nav>
  );
}

export function BottomNav({ admin }: { admin?: ReactNode }) {
  const { m } = useI18n();
  return (
    <nav
      aria-label={m.nav.menu}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-md">
        {COMMON.map((name) => (
          <NavItem key={name} name={name} place="bottom" />
        ))}
        {admin}
      </ul>
    </nav>
  );
}
