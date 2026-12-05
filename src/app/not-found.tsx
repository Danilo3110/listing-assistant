import Link from 'next/link';
import { primaryButton } from '@/components/styles';
import { getI18n } from '@/i18n/server';

export default async function NotFound() {
  const { m } = await getI18n();
  return (
    <main className="grid min-h-[70svh] place-items-center px-5 text-center">
      <div>
        <p className="text-[0.9rem] font-bold text-accent">404</p>
        <h1 className="mt-1 text-[1.8rem]">{m.notFound.title}</h1>
        <p className="mt-2 text-muted">{m.notFound.text}</p>
        <Link href="/items" className={`${primaryButton} mt-6`}>
          {m.notFound.back}
        </Link>
      </div>
    </main>
  );
}
