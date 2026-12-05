import { Sparkles } from 'lucide-react';
import { getI18n } from '@/i18n/server';
import { requireUser } from '@/lib/session';

export default async function DemoBanner() {
  const [user, { m }] = await Promise.all([requireUser(), getI18n()]);
  if (user.role !== 'demo') return null;
  return (
    <div role="note" className="border-b border-amber/25 bg-amber-soft text-amber">
      <div className="container flex items-start gap-2.5 py-3 text-[0.9rem]">
        <Sparkles size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        <p>
          <strong className="font-extrabold">{m.demo.bannerTitle}</strong> {m.demo.banner}
        </p>
      </div>
    </div>
  );
}
