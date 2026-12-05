'use client';

import { useActionState } from 'react';
import { LoaderCircle, LogIn } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { signIn, type SignInState } from '@/lib/auth-actions';
import DemoButton from './DemoButton';
import { card, input, label, primaryButton } from './styles';

const INITIAL_STATE: SignInState = { error: null, email: '' };

/** `passwordChanged`: the owner's new-password link was just used. */
export default function LoginForm({ passwordChanged = false }: { passwordChanged?: boolean }) {
  const [state, formAction, pending] = useActionState(signIn, INITIAL_STATE);
  const { m } = useI18n();

  return (
    <form action={formAction} className={`${card} grid gap-4 shadow-soft`}>
      <div>
        <h1 className="text-[1.6rem]">{m.login.title}</h1>
        <p className="mt-1 text-[0.92rem] text-muted">{m.login.intro}</p>
      </div>
      {passwordChanged && (
        <p
          role="status"
          className="rounded-xl bg-primary-soft px-4 py-3 text-[0.92rem] font-semibold text-primary"
        >
          {m.login.passwordChanged}
        </p>
      )}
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

/** Under the sign-in form: the demo account for people who want to try the app. */
export function DemoSignIn() {
  const { m } = useI18n();
  return (
    <div className="grid gap-2 text-center">
      <DemoButton label={m.login.demo} full />
      <p className="text-[0.85rem] text-muted">{m.login.demoHint}</p>
    </div>
  );
}
