'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, PenLine, Pencil } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { saveListing } from '@/lib/item-actions';
import type { Comparable } from '@/lib/items';
import {
  validateListing,
  type ListingErrors,
  type ListingFormValues,
  TITLE_LIMITS,
} from '@/lib/listing';
import CopyButton from './CopyButton';
import { fieldError, ghostButton, hint, input, label, primaryButton } from './styles';

export type ListingView = {
  title: string;
  description: string;
  price: number;
  priceNote: string | null;
  comparables: Comparable[];
  kpCategory: string | null;
  ownerEdited: boolean;
};

type Props = {
  itemId: number;
  listing: ListingView | null;
  /** Used when the owner starts a listing from scratch. */
  draft: ListingFormValues;
};

export function Block({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-line pt-4 first:border-t-0 first:pt-0">
      <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3 className="text-[0.82rem] font-bold tracking-wide text-muted uppercase">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

/**
 * The listing's title, price and description, ready to copy, and the form to change them.
 * Without a listing yet, the owner can write one here instead of waiting for processing.
 */
export default function ListingText({ itemId, listing, draft }: Props) {
  const { m, format, plural, price } = useI18n();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<ListingFormValues>(draft);
  const [errors, setErrors] = useState<ListingErrors>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const text = m.listing.form;

  function open() {
    setValues(
      listing
        ? {
            title: listing.title,
            description: listing.description,
            price: String(listing.price),
            kpCategory: listing.kpCategory ?? draft.kpCategory,
          }
        : draft,
    );
    setErrors({});
    setEditing(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const check = validateListing(values);
    if (check.errors) {
      setErrors(check.errors);
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      const result = await saveListing(itemId, values);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    if (!listing) {
      return (
        <button type="button" onClick={open} className={`${ghostButton} justify-self-start`}>
          <PenLine size={17} aria-hidden="true" />
          {m.listing.write}
        </button>
      );
    }
    return (
      <>
        <Block
          title={m.listing.titleLabel}
          action={<CopyButton text={listing.title} label={m.listing.copyTitle} />}
        >
          <p className="text-[1.1rem] font-bold">{listing.title}</p>
          {listing.ownerEdited && (
            <p className="mt-1 text-[0.8rem] font-semibold text-muted">{m.listing.ownerEdited}</p>
          )}
        </Block>

        <Block
          title={m.listing.price}
          action={<CopyButton text={String(listing.price)} label={m.listing.copyPrice} />}
        >
          <p className="text-[1.6rem] font-extrabold text-accent">{price(listing.price)}</p>
          {listing.priceNote && (
            <p className="mt-1 text-[0.92rem] text-muted">{listing.priceNote}</p>
          )}
          {listing.comparables.length > 0 && (
            <details className="mt-3 rounded-xl bg-paper px-4 py-3">
              <summary className="cursor-pointer text-[0.9rem] font-bold">
                {format(m.listing.comparables, { count: listing.comparables.length })}
              </summary>
              <ul className="mt-2 grid gap-1.5 text-[0.9rem]">
                {listing.comparables.map((comparable, index) => (
                  <li key={index} className="flex justify-between gap-3">
                    {comparable.url ? (
                      <a
                        href={comparable.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2"
                      >
                        {comparable.title}
                      </a>
                    ) : (
                      <span>{comparable.title}</span>
                    )}
                    {comparable.price !== null && (
                      <span className="shrink-0 font-bold tabular-nums">
                        {price(comparable.price)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Block>

        <Block
          title={m.listing.description}
          action={<CopyButton text={listing.description} label={m.listing.copyDescription} />}
        >
          <p className="whitespace-pre-line">{listing.description}</p>
          <button
            type="button"
            onClick={open}
            className="mt-3 -ml-3 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[0.88rem] font-bold text-muted transition hover:bg-sunken hover:text-ink"
          >
            <Pencil size={15} aria-hidden="true" />
            {m.listing.editText}
          </button>
        </Block>
      </>
    );
  }

  const fieldProps = (name: keyof ListingFormValues) => ({
    id: `listing-${name}`,
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `listing-${name}-error` : undefined,
  });
  const error = (name: keyof ListingFormValues) =>
    errors[name] ? (
      <p id={`listing-${name}-error`} className={fieldError}>
        {text.errors[errors[name]]}
      </p>
    ) : null;
  const titleLength = values.title.trim().length;

  return (
    <form onSubmit={save} noValidate className="grid gap-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="listing-title" className={label}>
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

      <div>
        <label htmlFor="listing-description" className={label}>
          {text.description}
        </label>
        <textarea {...fieldProps('description')} rows={10} className={`${input} resize-y`} />
        <p className={hint}>{text.descriptionHint}</p>
        {error('description')}
      </div>

      <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
        <div>
          <label htmlFor="listing-price" className={label}>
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
          <label htmlFor="listing-kpCategory" className={label}>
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

      {failed && (
        <p role="alert" className="text-[0.9rem] font-semibold text-danger">
          {m.common.error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy && <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />}
          {text.save}
        </button>
        <button type="button" onClick={() => setEditing(false)} className={ghostButton}>
          {m.common.cancel}
        </button>
      </div>
    </form>
  );
}
