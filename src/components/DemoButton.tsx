'use client';

import { useActionState } from 'react';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import type { SignInState } from '@/lib/auth-actions';
import { signInDemo } from '@/lib/demo-actions';
import { ghostButton } from './styles';

const INITIAL: SignInState = { error: null, email: '' };

/** Signs in to the public demo account in one tap. */
export default function DemoButton({ label, full = false }: { label: string; full?: boolean }) {
  const [state, action, pending] = useActionState(signInDemo, INITIAL);
  const { m } = useI18n();
  return (
    <form action={action} className={full ? 'grid gap-2' : 'contents'}>
      <button type="submit" disabled={pending} className={`${ghostButton} ${full ? 'w-full' : ''}`}>
        {pending ? (
          <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />
        ) : (
          <Sparkles size={18} aria-hidden="true" />
        )}
        {label}
      </button>
      {state.error && (
        <p role="alert" className="text-[0.88rem] font-semibold text-danger">
          {m.login.errors.demo}
        </p>
      )}
    </form>
  );
}
