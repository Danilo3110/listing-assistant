import type { Metadata } from 'next';
import SettingsForm from '@/components/SettingsForm';
import { getI18n } from '@/i18n/server';
import { getSettings } from '@/lib/items';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.settings.title };
}

export default async function SettingsPage() {
  const [settings, { m }] = await Promise.all([getSettings(), getI18n()]);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[1.7rem]">{m.settings.title}</h1>
      <p className="mt-1 mb-5 text-muted">{m.settings.intro}</p>
      <SettingsForm values={settings} />
    </div>
  );
}
