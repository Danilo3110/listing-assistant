import type { Metadata } from 'next';
import StorageMeter from '@/components/StorageMeter';
import SweepUploads from '@/components/SweepUploads';
import { card } from '@/components/styles';
import { getI18n } from '@/i18n/server';
import { requireOwner } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.admin.storage.title };
}

export default async function AdminStoragePage() {
  const [, { m }] = await Promise.all([requireOwner(), getI18n()]);
  return (
    <>
      <StorageMeter />
      <section className={`${card} grid gap-3`} aria-labelledby="sweep-title">
        <div>
          <h2 id="sweep-title" className="text-lg">
            {m.admin.sweep.title}
          </h2>
          <p className="text-[0.92rem] text-muted">{m.admin.sweep.text}</p>
        </div>
        <SweepUploads />
      </section>
    </>
  );
}
