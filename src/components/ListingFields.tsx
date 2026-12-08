'use client';

import { useI18n } from '@/i18n/client';
import { TITLE_LIMITS, type ListingErrors, type ListingFormValues } from '@/lib/listing';
import { fieldError, hint, input, label } from './styles';

type Props = {
  values: ListingFormValues;
  errors: ListingErrors;
  onChange: (patch: Partial<ListingFormValues>) => void;
};

const fieldId = (name: keyof ListingFormValues) => `listing-field-${name}`;

/** The listing's text fields, on the item page and in the edit form. */
export default function ListingFields({ values, errors, onChange }: Props) {
  const { m, plural } = useI18n();
  const text = m.listing.form;

  const fieldProps = (name: keyof ListingFormValues) => ({
    id: fieldId(name),
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange({ [name]: event.target.value }),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${fieldId(name)}-error` : undefined,
  });
  const error = (name: keyof ListingFormValues) =>
    errors[name] ? (
      <p id={`${fieldId(name)}-error`} className={fieldError}>
        {text.errors[errors[name]]}
      </p>
    ) : null;
  const titleLength = values.title.trim().length;

  return (
    <>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={fieldId('title')} className={label}>
            {text.title}
          </label>
          <span
            className={`text-[0.8rem] font-semibold tabular-nums ${titleLength > TITLE_LIMITS.max ? 'text-danger' : 'text-muted'}`}
          >
            {plural(text.characters, titleLength)}
          </span>
        </div>
        <input {...fieldProps('title')} autoComplete="off" className={input} />
        <p className={hint}>{text.titleHint}</p>
        {error('title')}
      </div>

      <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
        <div>
          <label htmlFor={fieldId('price')} className={label}>
            {text.price}
          </label>
          <div className="relative">
            <input
              {...fieldProps('price')}
              inputMode="numeric"
              autoComplete="off"
              className={`${input} pr-14`}
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[0.9rem] text-muted">
              {m.common.currency}
            </span>
          </div>
          {error('price')}
        </div>
        <div>
          <label htmlFor={fieldId('kpCategory')} className={label}>
            {text.kpCategory}
          </label>
          <input
            {...fieldProps('kpCategory')}
            placeholder={text.kpCategoryPlaceholder}
            autoComplete="off"
            className={input}
          />
          {error('kpCategory')}
        </div>
      </div>

      <div>
        <label htmlFor={fieldId('description')} className={label}>
          {text.description}
        </label>
        <textarea {...fieldProps('description')} rows={10} className={`${input} resize-y`} />
        <p className={hint}>{text.descriptionHint}</p>
        {error('description')}
      </div>
    </>
  );
}
