import type { Metadata } from 'next';
import UsersPanel from '@/components/UsersPanel';
import { getI18n } from '@/i18n/server';
import { db } from '@/lib/db';
import { DEMO_EMAIL, DEMO_PASSWORD } from '@/lib/demo';
import { requireOwner } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.users.title };
}

export default async function AdminUsersPage() {
  const user = await requireOwner();

  const [users, demo, pending, { m }] = await Promise.all([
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
    db.user.findFirst({ where: { role: 'demo' }, select: { demoResetAt: true } }),
    db.invite.findMany({
      where: { createdById: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, kind: true, expiresAt: true, user: { select: { name: true } } },
    }),
    getI18n(),
  ]);

  return (
    <>
      <p className="text-muted">{m.users.intro}</p>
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
          exists: demo !== null,
          restoredAt: demo?.demoResetAt ?? null,
        }}
      />
    </>
  );
}
