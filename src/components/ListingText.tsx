'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PenLine, Pencil } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { saveListing } from '@/lib/item-actions';
import type { Comparable } from '@/lib/items';
import { validateListing, type ListingErrors, type ListingFormValues } from '@/lib/listing';
import CopyButton from './CopyButton';
import ListingFields from './ListingFields';
import { ghostButton, primaryButton } from './styles';
import { Block } from './Block';
import { StepMark, useGuide } from './PostGuide';
import { Spinner } from './Spinner';
import { useToast } from './Toaster';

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
  /** The owner's text for every listing, kept out of the description. */
  footer: string;
  /** What to pick in KP's form, shown after the title: KP asks for it before the description. */
  kpFields?: React.ReactNode;
};

/** The listing ready to copy, and its edit form; without one, the owner can write it here. */
export default function ListingText({ itemId, listing, draft, footer, kpFields }: Props) {
  const { m, format, price } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const guide = useGuide();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<ListingFormValues>(draft);
  const [errors, setErrors] = useState<ListingErrors>({});
  const [busy, setBusy] = useState(false);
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
      toast({ tone: 'error', text: m.toast.checkFields });
      return;
    }
    setBusy(true);
    try {
      const result = await saveListing(itemId, values);
      if (!result.ok) {
        setErrors(result.errors);
        toast({ tone: 'error', text: m.toast.checkFields });
        return;
      }
      setEditing(false);
      toast({ tone: 'success', text: m.toast.listingSaved });
      router.refresh();
    } catch {
      toast({ tone: 'error', text: m.common.error });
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
          mark={<StepMark step="title" />}
          action={<CopyButton text={listing.title} label={m.listing.copyTitle} step="title" />}
        >
          <p className="text-[1.1rem] font-bold">{listing.title}</p>
          {listing.ownerEdited && (
            <p className="mt-1 text-[0.8rem] font-semibold text-muted">{m.listing.ownerEdited}</p>
          )}
        </Block>

        {kpFields}

        <Block
          title={m.listing.price}
          mark={<StepMark step="price" />}
          action={
            <CopyButton text={String(listing.price)} label={m.listing.copyPrice} step="price" />
          }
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
          mark={<StepMark step="description" />}
          action={
            // KP has one description field, so the guide copies the footer along with it.
            guide && footer ? (
              <CopyButton
                text={`${listing.description}\n\n${footer}`}
                label={m.guide.copyWithFooter}
                step={['description', 'footer']}
              />
            ) : (
              <CopyButton
                text={listing.description}
                label={m.listing.copyDescription}
                step="description"
              />
            )
          }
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

        {footer && (
          <Block
            title={m.listing.footer}
            mark={<StepMark step="footer" />}
            action={<CopyButton text={footer} label={m.listing.copyFooter} step="footer" />}
          >
            <p className="whitespace-pre-line">{footer}</p>
            <p className="mt-2 text-[0.82rem] text-muted">
              {guide ? m.guide.footerHint : m.listing.footerHint}
            </p>
          </Block>
        )}
      </>
    );
  }

  return (
    <form onSubmit={save} noValidate className="grid gap-5">
      <ListingFields
        values={values}
        errors={errors}
        onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
      />

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy && <Spinner />}
          {text.save}
        </button>
        <button type="button" onClick={() => setEditing(false)} className={ghostButton}>
          {m.common.cancel}
        </button>
      </div>
    </form>
  );
}
