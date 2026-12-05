import AdminTabs from '@/components/AdminTabs';
import { getI18n } from '@/i18n/server';
import { requireOwner } from '@/lib/session';

// A layout isn't rendered again when switching tabs, so each page checks the owner too.
export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
  const [, { m }] = await Promise.all([requireOwner(), getI18n()]);
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <header>
        <h1 className="text-[1.7rem]">{m.admin.title}</h1>
        <p className="mt-1 text-muted">{m.admin.intro}</p>
      </header>
      <AdminTabs />
      {children}
    </div>
  );
}
