'use client';

import { useActionState } from 'react';
import { CircleCheck, LoaderCircle } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import type { SettingsValues } from '@/lib/items';
import { saveSettings, type SettingsState } from '@/lib/settings-actions';
import { card, hint, input, label, primaryButton } from './styles';

const INITIAL: SettingsState = { status: 'idle' };

const checkbox = 'size-5 shrink-0 cursor-pointer accent-primary';

export default function SettingsForm({ values }: { values: SettingsValues }) {
  const [state, formAction, pending] = useActionState(saveSettings, INITIAL);
  const { m } = useI18n();
  const text = m.settings;

  return (
    <form action={formAction} className="grid gap-4">
      <section aria-labelledby="delivery-title" className={`${card} grid gap-5`}>
        <h2 id="delivery-title" className="text-lg">
          {text.delivery}
        </h2>
        <div>
          <label htmlFor="city" className={label}>
            {text.city}
          </label>
          <input
            id="city"
            name="city"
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
          <h2 id="fit-title" className="text-lg">
            {text.fit}
          </h2>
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
            defaultValue={values.build}
            placeholder={text.buildPlaceholder}
            className={input}
          />
        </div>
      </section>

      <section aria-labelledby="footer-title" className={`${card} grid gap-3`}>
        <h2 id="footer-title" className="text-lg">
          {text.footer}
        </h2>
        <textarea
          id="footer"
          name="footer"
          aria-labelledby="footer-title"
          defaultValue={values.footer}
          rows={3}
          placeholder={text.footerPlaceholder}
          className={`${input} resize-y`}
        />
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending && <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />}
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
