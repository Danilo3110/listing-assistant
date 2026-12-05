import { LoaderCircle } from 'lucide-react';
import { getI18n } from '@/i18n/server';

export default async function Loading() {
  const { m } = await getI18n();
  return (
    <div role="status" className="grid min-h-[40vh] place-items-center text-muted">
      <LoaderCircle size={28} aria-hidden="true" className="animate-spin" />
      <span className="sr-only">{m.common.loading}</span>
    </div>
  );
}
