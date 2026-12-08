'use client';

import { useActionState } from 'react';
import { CircleCheck } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import type { SettingsValues } from '@/lib/items';
import { SETTINGS_MAX } from '@/lib/settings';
import { saveSettings, type SettingsState } from '@/lib/settings-actions';
import { card, hint, input, label, primaryButton } from './styles';
import { Spinner } from './Spinner';
import { useToast } from './Toaster';

const INITIAL: SettingsState = { status: 'idle' };

const checkbox = 'size-5 shrink-0 cursor-pointer accent-primary';

export default function SettingsForm({ values }: { values: SettingsValues }) {
  const { m } = useI18n();
  const toast = useToast();
  const text = m.settings;
  const [state, formAction, pending] = useActionState(
    async (previous: SettingsState, formData: FormData) => {
      try {
        const next = await saveSettings(previous, formData);
        if (next.status === 'saved') toast({ tone: 'success', text: m.toast.settingsSaved });
        if (next.status === 'invalid') toast({ tone: 'error', text: text.tooLong });
        return next;
      } catch (error) {
        toast({ tone: 'error', text: m.common.error });
        throw error;
      }
    },
    INITIAL,
  );

  return (
    <form action={formAction} className="grid gap-4">
      <section aria-labelledby="delivery-title" className={`${card} grid gap-5`}>
        <h3 id="delivery-title" className="text-lg">
          {text.delivery}
        </h3>
        <div>
          <label htmlFor="city" className={label}>
            {text.city}
          </label>
          <input
            id="city"
            name="city"
            maxLength={SETTINGS_MAX.city}
            defaultValue={values.city}
            placeholder={text.cityPlaceholder}
            className={input}
          />
        </div>
        <label className="flex items-center gap-3 font-semibold">
          <input
            type="checkbox"
            name="pickup"
            defaultChecked={values.pickup}
            className={checkbox}
          />
          {text.pickup}
        </label>
        <label className="flex items-center gap-3 font-semibold">
          <input
            type="checkbox"
            name="shipping"
            defaultChecked={values.shipping}
            className={checkbox}
          />
          {text.shipping}
        </label>
      </section>

      <section aria-labelledby="fit-title" className={`${card} grid gap-5`}>
        <div>
          <h3 id="fit-title" className="text-lg">
            {text.fit}
          </h3>
          <p className={hint}>{text.fitHint}</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="fitHeight" className={label}>
              {text.height}
            </label>
            <input
              id="fitHeight"
              name="fitHeight"
              maxLength={SETTINGS_MAX.fitHeight}
              defaultValue={values.fitHeight}
              placeholder={text.heightPlaceholder}
              className={input}
            />
          </div>
          <div>
            <label htmlFor="fitWeight" className={label}>
              {text.weight}
            </label>
            <input
              id="fitWeight"
              name="fitWeight"
              maxLength={SETTINGS_MAX.fitWeight}
              defaultValue={values.fitWeight}
              placeholder={text.weightPlaceholder}
              className={input}
            />
          </div>
        </div>
        <div>
          <label htmlFor="build" className={label}>
            {text.build}
          </label>
          <input
            id="build"
            name="build"
            maxLength={SETTINGS_MAX.build}
            defaultValue={values.build}
            placeholder={text.buildPlaceholder}
            className={input}
          />
        </div>
      </section>

      <section aria-labelledby="footer-title" className={`${card} grid gap-3`}>
        <h3 id="footer-title" className="text-lg">
          {text.footer}
        </h3>
        <p className={hint}>{text.footerHint}</p>
        <textarea
          id="footer"
          name="footer"
          maxLength={SETTINGS_MAX.footer}
          aria-labelledby="footer-title"
          defaultValue={values.footer}
          rows={3}
          placeholder={text.footerPlaceholder}
          className={`${input} resize-y`}
        />
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending && <Spinner />}
          {text.save}
        </button>
        <p role="status" className="text-[0.92rem] font-semibold">
          {state.status === 'saved' && !pending && (
            <span className="inline-flex items-center gap-1.5 text-primary">
              <CircleCheck size={18} aria-hidden="true" />
              {m.common.saved}
            </span>
          )}
          {state.status === 'invalid' && <span className="text-danger">{text.tooLong}</span>}
        </p>
      </div>
    </form>
  );
}
