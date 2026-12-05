import type { Metadata } from 'next';
import Link from 'next/link';
import { Users } from 'lucide-react';
import SettingsForm from '@/components/SettingsForm';
import StorageMeter from '@/components/StorageMeter';
import TwoFactorCard from '@/components/TwoFactorCard';
import { card, ghostButton } from '@/components/styles';
import { getI18n } from '@/i18n/server';
import { getSettings } from '@/lib/items';
import { requireUser } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.settings.title };
}

export default async function SettingsPage() {
  const [settings, { m }, user] = await Promise.all([getSettings(), getI18n(), requireUser()]);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[1.7rem]">{m.settings.title}</h1>
      <p className="mt-1 mb-5 text-muted">{m.settings.intro}</p>
      <SettingsForm values={settings} />
      {user.role !== 'demo' && <TwoFactorCard enabled={user.twoFactorEnabled === true} />}
      {user.role === 'owner' && <StorageMeter />}
      {user.role === 'owner' && (
        <section
          className={`${card} mt-5 flex flex-wrap items-center justify-between gap-4`}
          aria-labelledby="users-title"
        >
          <div className="max-w-md">
            <h2 id="users-title" className="text-lg">
              {m.settings.users}
            </h2>
            <p className="text-[0.92rem] text-muted">{m.settings.usersText}</p>
          </div>
          <Link href="/users" className={ghostButton}>
            <Users size={17} aria-hidden="true" />
            {m.settings.usersOpen}
          </Link>
        </section>
      )}
    </div>
  );
}
