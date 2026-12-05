'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HardDrive, Users } from 'lucide-react';
import { useI18n } from '@/i18n/client';

const TABS = [
  { href: '/admin/users', key: 'users', icon: Users },
  { href: '/admin/storage', key: 'storage', icon: HardDrive },
] as const;

export default function AdminTabs() {
  const pathname = usePathname();
  const { m } = useI18n();
  return (
    <nav aria-label={m.admin.title} className="flex w-fit gap-1 rounded-full bg-sunken p-1">
      {TABS.map(({ href, key, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? 'page' : undefined}
          className="inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[0.93rem] font-bold text-muted transition hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink aria-[current=page]:shadow-sm"
        >
          <Icon size={17} aria-hidden="true" />
          {m.admin.tabs[key]}
        </Link>
      ))}
    </nav>
  );
}
