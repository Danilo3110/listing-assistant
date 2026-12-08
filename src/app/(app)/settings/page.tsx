import type { Metadata } from 'next';
import HowItWorks from '@/components/HowItWorks';
import SettingsForm from '@/components/SettingsForm';
import TwoFactorCard from '@/components/TwoFactorCard';
import { getI18n } from '@/i18n/server';
import { getSettings } from '@/lib/items';
import { requireUser } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.settings.title };
}

// Everyone's own settings. Running the app (users, storage) is under /admin.
export default async function SettingsPage() {
  const [settings, { m }, user] = await Promise.all([getSettings(), getI18n(), requireUser()]);
  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <h1 className="text-[1.7rem]">{m.settings.title}</h1>
      <section aria-labelledby="listings-title" className="grid gap-4">
        <div>
          <h2 id="listings-title" className="text-xl">
            {m.settings.listings}
          </h2>
          <p className="mt-1 text-muted">{m.settings.intro}</p>
        </div>
        <SettingsForm values={settings} />
      </section>
      {user.role !== 'demo' && (
        <section aria-labelledby="account-title" className="grid gap-4">
          <h2 id="account-title" className="text-xl">
            {m.settings.account}
          </h2>
          <TwoFactorCard enabled={user.twoFactorEnabled === true} />
        </section>
      )}
      <HowItWorks />
    </div>
  );
}
