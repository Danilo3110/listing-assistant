'use client';

import { useState, useTransition } from 'react';
import { KeyRound, RotateCcw, Sparkles, UserPlus, X } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { resetDemoNow } from '@/lib/demo-actions';
import { createInvite, createResetLink, revokeInvite, type LinkResult } from '@/lib/invite-actions';
import CopyButton from './CopyButton';
import { Block } from './Block';
import { card, ghostButton, iconButton, primaryButton } from './styles';
import { BusyIcon } from './Spinner';
import { useToast } from './Toaster';

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
  items: number;
  you: boolean;
};

export type PendingLink = {
  id: string;
  kind: 'SIGNUP' | 'RESET';
  name: string | null;
  expiresAt: Date;
};

type Props = {
  users: UserRow[];
  pending: PendingLink[];
  demo: { email: string; password: string; exists: boolean; restoredAt: Date | null };
};

type Shown = { url: string; kind: 'SIGNUP' | 'RESET'; name?: string };

const ROLE_KEYS = ['owner', 'user', 'demo'] as const;
type RoleKey = (typeof ROLE_KEYS)[number];
const roleKey = (role: string): RoleKey =>
  ROLE_KEYS.includes(role as RoleKey) ? (role as RoleKey) : 'user';

/** Owner's user management: invitations, new-password links and the demo account. */
export default function UsersPanel({ users, pending, demo }: Props) {
  const { m, format, plural, date, dateTime } = useI18n();
  const text = m.users;
  const [shown, setShown] = useState<Shown | null>(null);
  /** Which section shows the error of the last action. */
  const [failed, setFailed] = useState<'links' | 'demo' | null>(null);
  const [inviting, setInviting] = useState(false);
  const [demoDone, setDemoDone] = useState(false);
  const [busy, startTransition] = useTransition();
  const toast = useToast();
  const failToast = () => toast({ tone: 'error', text: m.common.error });

  function makeLink(action: () => Promise<LinkResult>, kind: Shown['kind'], name?: string) {
    setFailed(null);
    setInviting(kind === 'SIGNUP');
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) {
          setShown({ url: result.url, kind, name });
          toast({ tone: 'success', text: m.toast.linkMade });
        } else {
          setFailed('links');
          failToast();
        }
      } catch {
        setFailed('links');
        failToast();
      }
    });
  }

  function run(
    action: () => Promise<unknown>,
    section: 'links' | 'demo',
    done: string,
    onDone?: () => void,
  ) {
    setFailed(null);
    setInviting(false);
    startTransition(async () => {
      try {
        await action();
        onDone?.();
        toast({ tone: 'success', text: done });
      } catch {
        setFailed(section);
        failToast();
      }
    });
  }

  const error = (section: 'links' | 'demo') =>
    failed === section && (
      <p role="alert" className="text-[0.9rem] font-semibold text-danger">
        {m.common.error}
      </p>
    );

  return (
    <div className="grid gap-5">
      <section className={`${card} grid gap-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg">{text.invite}</h2>
            <p className="text-[0.88rem] text-muted">{text.inviteHint}</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => makeLink(createInvite, 'SIGNUP')}
            className={primaryButton}
          >
            <BusyIcon icon={UserPlus} busy={busy && inviting} />
            {text.invite}
          </button>
        </div>
        {shown && (
          <div className="grid gap-3 rounded-2xl border border-primary/25 bg-primary-soft p-4">
            <p className="text-[0.92rem] font-semibold">
              {shown.kind === 'SIGNUP'
                ? text.linkSignup
                : format(text.linkReset, { name: shown.name ?? '' })}
            </p>
            <p className="rounded-xl bg-surface px-3 py-2.5 font-mono text-[0.85rem] break-all select-all">
              {shown.url}
            </p>
            <CopyButton key={shown.url} text={shown.url} label={text.copyLink} />
          </div>
        )}
        {error('links')}
      </section>

      <section className={`${card} grid gap-5`}>
        <Block title={text.accounts}>
          <ul className="grid gap-2">
            {users.map((user) => (
              <li
                key={user.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper py-2.5 pr-2 pl-4"
              >
                <div className="min-w-0">
                  <p className="font-bold">
                    {user.name}
                    {user.you && <span className="font-semibold text-muted"> · {text.you}</span>}
                  </p>
                  <p className="text-[0.85rem] break-all text-muted">{user.email}</p>
                  <p className="text-[0.8rem] text-muted">
                    {text.roles[roleKey(user.role)]} ·{' '}
                    {format(text.joined, { date: date(user.createdAt) })} ·{' '}
                    {plural(text.itemCount, user.items)}
                  </p>
                </div>
                {!user.you && user.role !== 'demo' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => makeLink(() => createResetLink(user.id), 'RESET', user.name)}
                    className={`${ghostButton} min-h-10 px-4 text-[0.88rem]`}
                  >
                    <KeyRound size={16} aria-hidden="true" />
                    {text.reset}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Block>

        <Block title={text.pending}>
          {pending.length === 0 ? (
            <p className="text-[0.92rem] text-muted">{text.noPending}</p>
          ) : (
            <ul className="grid gap-2">
              {pending.map((link) => (
                <li
                  key={link.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-paper py-2 pr-2 pl-4"
                >
                  <div>
                    <p className="font-semibold">
                      {link.kind === 'SIGNUP'
                        ? text.kinds.SIGNUP
                        : format(text.kinds.RESET, { name: link.name ?? '' })}
                    </p>
                    <p className="text-[0.82rem] text-muted">
                      {format(text.expires, { date: date(link.expiresAt) })}
                    </p>
                  </div>
                  <button
                    type="button"
                    title={text.revoke}
                    aria-label={text.revoke}
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => revokeInvite(link.id),
                        'links',
                        m.toast.revoked,
                        () => setShown(null),
                      )
                    }
                    className={iconButton}
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </section>

      <section className={`${card} grid gap-3`}>
        <div className="flex items-center gap-2">
          <Sparkles size={19} aria-hidden="true" className="text-primary" />
          <h2 className="text-lg">{text.demoTitle}</h2>
        </div>
        <p className="text-[0.92rem] text-muted">{text.demoText}</p>
        {demo.exists && (
          <p className="rounded-xl bg-paper px-4 py-3 text-[0.92rem] font-semibold">
            {format(text.demoLogin, { email: demo.email, password: demo.password })}
          </p>
        )}
        {demo.restoredAt && (
          <p className="text-[0.9rem] text-muted">
            {format(text.demoLast, { date: dateTime(demo.restoredAt) })}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => run(resetDemoNow, 'demo', text.demoDone, () => setDemoDone(true))}
            className={ghostButton}
          >
            <RotateCcw size={17} aria-hidden="true" />
            {demo.exists ? text.demoReset : text.demoCreate}
          </button>
          {demoDone && (
            <p role="status" className="text-[0.9rem] font-semibold text-primary">
              {text.demoDone}
            </p>
          )}
        </div>
        {error('demo')}
      </section>
    </div>
  );
}
