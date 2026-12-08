'use client';

import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { confirmTwoFactor, startTwoFactor, turnOffTwoFactor } from '@/lib/two-factor-actions';
import CopyButton from './CopyButton';
import PasswordInput from './PasswordInput';
import SubmitButton from './SubmitButton';
import { useToast } from './Toaster';
import {
  card,
  dangerButton,
  errorAlert,
  ghostButton,
  hint,
  input,
  label,
  primaryButton,
} from './styles';

type Setup = { qr: string; secret: string; backupCodes: string[] };

/** Turns two-step sign-in (authenticator app codes) on and off. */
export default function TwoFactorCard({ enabled }: { enabled: boolean }) {
  const { m } = useI18n();
  const text = m.settings.twoFactor;
  const [asking, setAsking] = useState(false);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState<keyof typeof text.errors | 'failed' | null>(null);
  const toast = useToast();

  /** A form action that reports a failed request instead of breaking the page. */
  const guarded = (action: (formData: FormData) => Promise<void>) => async (formData: FormData) => {
    try {
      await action(formData);
    } catch {
      setError('failed');
      toast({ tone: 'error', text: m.common.error });
    }
  };

  const start = guarded(async (formData) => {
    const result = await startTwoFactor(formData);
    if (!result.ok) {
      setError('password');
      toast({ tone: 'error', text: text.errors.password });
      return;
    }
    setSetup(result);
    setAsking(false);
    setError(null);
  });

  const confirm = guarded(async (formData) => {
    const { ok } = await confirmTwoFactor(formData);
    if (!ok) {
      setError('code');
      toast({ tone: 'error', text: text.errors.code });
      return;
    }
    setSetup(null);
    setError(null);
    toast({ tone: 'success', text: m.toast.twoFactorOn });
  });

  const turnOff = guarded(async (formData) => {
    const { ok } = await turnOffTwoFactor(formData);
    if (!ok) {
      setError('password');
      toast({ tone: 'error', text: text.errors.password });
      return;
    }
    setAsking(false);
    setError(null);
    toast({ tone: 'success', text: m.toast.twoFactorOff });
  });

  function cancel() {
    setAsking(false);
    setSetup(null);
    setError(null);
  }

  return (
    <section className={`${card} grid gap-4`} aria-labelledby="two-factor-title">
      <div className="max-w-xl">
        <h3 id="two-factor-title" className="flex items-center gap-2 text-lg">
          {enabled && <ShieldCheck size={19} aria-hidden="true" className="text-primary" />}
          {text.title}
        </h3>
        <p className="text-[0.92rem] text-muted">{enabled ? text.on : text.intro}</p>
      </div>

      {setup ? (
        <div className="grid gap-5">
          <div className="flex flex-wrap items-start gap-5">
            <div
              role="img"
              aria-label={text.qr}
              className="w-44 shrink-0 overflow-hidden rounded-xl border border-line"
              dangerouslySetInnerHTML={{ __html: setup.qr }}
            />
            <div className="grid max-w-sm gap-2 text-[0.92rem]">
              <p>{text.scan}</p>
              <p className="text-muted">
                {text.manual}{' '}
                <code className="font-mono text-[0.85rem] break-all text-ink">{setup.secret}</code>
              </p>
            </div>
          </div>
          <div>
            <h3 className="text-base">{text.backupTitle}</h3>
            <p className={hint}>{text.backupText}</p>
            <ul className="my-3 grid max-w-xs grid-cols-2 gap-x-6 gap-y-1 font-mono text-[0.95rem]">
              {setup.backupCodes.map((code) => (
                <li key={code}>{code}</li>
              ))}
            </ul>
            <CopyButton text={setup.backupCodes.join('\n')} />
          </div>
          <form action={confirm} className="grid gap-3 sm:max-w-xs">
            <div>
              <label htmlFor="two-factor-code" className={label}>
                {text.code}
              </label>
              <input
                id="two-factor-code"
                name="code"
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={7}
                className={`${input} font-mono tracking-[0.2em]`}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <SubmitButton className={primaryButton}>{text.confirm}</SubmitButton>
              <button type="button" onClick={cancel} className={ghostButton}>
                {m.common.cancel}
              </button>
            </div>
          </form>
        </div>
      ) : asking ? (
        <form action={enabled ? turnOff : start} className="grid gap-3 sm:max-w-xs">
          <div>
            <label htmlFor="two-factor-password" className={label}>
              {text.password}
            </label>
            <PasswordInput
              id="two-factor-password"
              name="password"
              autoComplete="current-password"
              required
              className={input}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <SubmitButton className={enabled ? dangerButton : primaryButton}>
              {enabled ? text.turnOff : text.next}
            </SubmitButton>
            <button type="button" onClick={cancel} className={ghostButton}>
              {m.common.cancel}
            </button>
          </div>
        </form>
      ) : (
        <div>
          <button
            type="button"
            onClick={() => setAsking(true)}
            className={enabled ? ghostButton : primaryButton}
          >
            {enabled ? text.turnOff : text.turnOn}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className={errorAlert}>
          {error === 'failed' ? m.common.error : text.errors[error]}
        </p>
      )}
    </section>
  );
}
