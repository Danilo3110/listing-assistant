import { Spinner } from '@/components/Spinner';
import { getI18n } from '@/i18n/server';

export default async function Loading() {
  const { m } = await getI18n();
  return (
    <div role="status" className="grid min-h-[40vh] place-items-center text-muted">
      <Spinner size={28} />
      <span className="sr-only">{m.common.loading}</span>
    </div>
  );
}
