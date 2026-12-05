import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import UsersPanel from '@/components/UsersPanel';
import { getI18n } from '@/i18n/server';
import { db } from '@/lib/db';
import { DEMO_EMAIL, DEMO_PASSWORD } from '@/lib/demo';
import { requireUser } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.users.title };
}

// The owner's page only: everyone else gets a 404.
export default async function UsersPage() {
  const user = await requireUser();
  if (user.role !== 'owner') notFound();

  const [users, pending, { m }] = await Promise.all([
    db.user.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
    db.invite.findMany({
      where: { createdById: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, kind: true, expiresAt: true, user: { select: { name: true } } },
    }),
    getI18n(),
  ]);

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <header>
        <h1 className="text-[1.7rem]">{m.users.title}</h1>
        <p className="mt-1 text-muted">{m.users.intro}</p>
      </header>
      <UsersPanel
        users={users.map(({ _count, ...row }) => ({
          ...row,
          items: _count.items,
          you: row.id === user.id,
        }))}
        pending={pending.map((link) => ({
          id: link.id,
          kind: link.kind,
          name: link.user?.name ?? null,
          expiresAt: link.expiresAt,
        }))}
        demo={{
          email: DEMO_EMAIL,
          password: DEMO_PASSWORD,
          exists: users.some((row) => row.role === 'demo'),
        }}
      />
    </div>
  );
}
