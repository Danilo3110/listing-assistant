'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { LoaderCircle, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { verifyCode, type CodeState } from '@/lib/auth-actions';
import { card, input, label, primaryButton } from './styles';

const INITIAL_STATE: CodeState = { error: null };

/** Second sign-in step: an authenticator app code or a backup code. */
export default function CodeForm() {
  const [state, formAction, pending] = useActionState(verifyCode, INITIAL_STATE);
  const [backup, setBackup] = useState(false);
  // Controlled, so it stays ticked when a wrong code resets the form.
  const [trust, setTrust] = useState(false);
  const { m } = useI18n();
  const text = m.loginCode;

  return (
    <form action={formAction} className={`${card} grid gap-4 shadow-soft`}>
      <div>
        <h1 className="text-[1.6rem]">{text.title}</h1>
        <p className="mt-1 text-[0.92rem] text-muted">{backup ? text.backupIntro : text.intro}</p>
      </div>
      <input type="hidden" name="mode" value={backup ? 'backup' : 'app'} />
      <div>
        <label htmlFor="code" className={label}>
          {backup ? text.backupCode : text.code}
        </label>
        <input
          key={backup ? 'backup' : 'app'}
          id="code"
          name="code"
          required
          autoFocus
          autoComplete="one-time-code"
          inputMode={backup ? 'text' : 'numeric'}
          maxLength={backup ? 32 : 7}
          spellCheck={false}
          aria-invalid={state.error === 'code' ? true : undefined}
          className={`${input} font-mono tracking-[0.2em]`}
        />
      </div>
      <label className="flex items-center gap-2.5 text-[0.92rem]">
        <input
          type="checkbox"
          name="trust"
          checked={trust}
          onChange={(event) => setTrust(event.target.checked)}
          className="size-5 shrink-0 cursor-pointer accent-primary"
        />
        {text.trust}
      </label>
      {state.error && (
        <p
          role="alert"
          className="rounded-xl bg-danger-soft px-4 py-3 text-[0.92rem] font-semibold text-danger"
        >
          {text.errors[state.error]}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
        {pending ? (
          <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />
        ) : (
          <ShieldCheck size={18} aria-hidden="true" />
        )}
        {text.submit}
      </button>
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-2 text-[0.9rem]">
        <button
          type="button"
          onClick={() => setBackup((value) => !value)}
          className="cursor-pointer font-semibold text-primary underline-offset-4 hover:underline"
        >
          {backup ? text.useApp : text.useBackup}
        </button>
        <Link
          href="/login"
          className="text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {text.back}
        </Link>
      </div>
    </form>
  );
}
