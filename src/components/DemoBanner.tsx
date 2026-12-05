import { Sparkles } from 'lucide-react';
import { getI18n } from '@/i18n/server';
import { requireUser } from '@/lib/session';

/** A strip under the header while someone is in the public demo account. */
export default async function DemoBanner() {
  const [user, { m }] = await Promise.all([requireUser(), getI18n()]);
  if (user.role !== 'demo') return null;
  return (
    <div className="border-b border-primary/20 bg-primary-soft text-primary">
      <p className="container flex items-start gap-2 py-2.5 text-[0.88rem] font-semibold">
        <Sparkles size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        {m.demo.banner}
      </p>
    </div>
  );
}
