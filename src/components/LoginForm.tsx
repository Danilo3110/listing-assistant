'use client';

import { useActionState } from 'react';
import { LoaderCircle, LogIn } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { signIn, type SignInState } from '@/lib/auth-actions';
import { card, input, label, primaryButton } from './styles';

const INITIAL_STATE: SignInState = { error: null, email: '' };

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, INITIAL_STATE);
  const { m } = useI18n();

  return (
    <form action={formAction} className={`${card} grid gap-4 shadow-soft`}>
      <div>
        <h1 className="text-[1.6rem]">{m.login.title}</h1>
        <p className="mt-1 text-[0.92rem] text-muted">{m.login.intro}</p>
      </div>
      <div>
        <label htmlFor="email" className={label}>
          {m.login.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state.email}
          className={input}
        />
      </div>
      <div>
        <label htmlFor="password" className={label}>
          {m.login.password}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={input}
        />
      </div>
      {state.error && (
        <p
          role="alert"
          className="rounded-xl bg-danger-soft px-4 py-3 text-[0.92rem] font-semibold text-danger"
        >
          {m.login.errors[state.error]}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
        {pending ? (
          <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />
        ) : (
          <LogIn size={18} aria-hidden="true" />
        )}
        {m.login.submit}
      </button>
    </form>
  );
}
