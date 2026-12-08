'use client';

import { useState, useTransition } from 'react';
import {
  BadgeCheck,
  Ban,
  ExternalLink,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Send,
  Tag,
  Undo2,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { EventType, ItemStatus, Platform } from '@/generated/prisma/enums';
import { useI18n } from '@/i18n/client';
import {
  currentPrice,
  dayValue,
  daysOnSale,
  firstDate,
  firstPrice,
  nextEvents,
  parseDay,
  PLATFORM_KEYS,
  sortEvents,
  type MarketErrorCode,
} from '@/lib/market';
import {
  recordEvent,
  removePosting,
  reprocess,
  savePosting,
  undoLastEvent,
  type MarketResult,
} from '@/lib/market-actions';
import { Block } from './Block';
import { chip, ghostButton, hint, iconButton, input, label, primaryButton } from './styles';
import { Spinner } from './Spinner';
import { useToast } from './Toaster';

export type PanelEvent = { id: number; type: EventType; date: Date; price: number | null };
export type PanelPosting = { id: number; platform: Platform; url: string | null };

type Props = {
  itemId: number;
  status: ItemStatus;
  hasListing: boolean;
  listingPrice: number | null;
  createdAt: Date;
  updatedAt: Date;
  /** When the listing was last saved, by the agent or the owner. */
  listingAt: Date | null;
  events: PanelEvent[];
  postings: PanelPosting[];
  /** Today in Belgrade as "2026-12-05", computed on the server so server and client agree. */
  today: string;
};

const ICONS: Record<EventType, LucideIcon> = {
  POSTED: Send,
  RESUMED: Play,
  PRICE: Tag,
  PAUSED: Pause,
  REMOVED: Ban,
  SOLD: BadgeCheck,
};

type PricedEvent = 'POSTED' | 'PRICE' | 'SOLD';
const isPriced = (type: EventType): type is PricedEvent =>
  type === 'POSTED' || type === 'PRICE' || type === 'SOLD';

const ON_MARKET: ItemStatus[] = ['POSTED', 'PAUSED', 'REMOVED', 'SOLD'];

/**
 * Runs a market action and keeps its error, so each part of the panel can show its own. Both
 * outcomes are toasted too: `done` says what was saved.
 */
function useMarketAction() {
  const { m } = useI18n();
  const toast = useToast();
  const [error, setError] = useState<MarketErrorCode | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<MarketResult>, done: string, onDone?: () => void) {
    setError(null);
    setFailed(false);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) {
          onDone?.();
          toast({ tone: 'success', text: done });
        } else {
          setError(result.error);
          toast({ tone: 'error', text: m.market.errors[result.error] });
        }
      } catch {
        setFailed(true);
        toast({ tone: 'error', text: m.common.error });
      }
    });
  }

  function clear() {
    setError(null);
    setFailed(false);
  }

  return { run, clear, pending, error, failed };
}

function Alert({ error, failed }: { error: MarketErrorCode | null; failed: boolean }) {
  const { m } = useI18n();
  if (!error && !failed) return null;
  return (
    <p role="alert" className="text-[0.9rem] font-semibold text-danger">
      {error ? m.market.errors[error] : m.common.error}
    </p>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[0.82rem] font-bold text-muted">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

/** The item on the market: key dates and prices, next steps, ads, and a history with undo. */
export default function MarketPanel({
  itemId,
  status,
  hasListing,
  listingPrice,
  createdAt,
  updatedAt,
  listingAt,
  events,
  postings,
  today,
}: Props) {
  const { m, format, plural, price, date, dateTime } = useI18n();
  const [open, setOpen] = useState<EventType | null>(null);
  const [day, setDay] = useState(today);
  const [amount, setAmount] = useState('');
  // Selected platforms, each with its ad link.
  const [places, setPlaces] = useState<Partial<Record<Platform, string>>>({});
  const action = useMarketAction();

  const sorted = sortEvents(events);
  const last = sorted.at(-1);
  const sold = sorted.find((event) => event.type === 'SOLD');
  const posted = firstDate(events, 'POSTED');
  const days = daysOnSale(events, parseDay(today) ?? new Date());
  const now = currentPrice(events, listingPrice);
  const first = firstPrice(events, listingPrice);

  const steps = nextEvents(status, hasListing);
  const main: EventType = steps.includes('POSTED') ? 'POSTED' : 'SOLD';
  const ordered = [...steps].sort((a, b) => Number(b === main) - Number(a === main));

  function start(type: EventType) {
    action.clear();
    setOpen(type);
    setDay(today);
    setAmount(
      type === 'POSTED' ? String(listingPrice ?? '') : type === 'SOLD' ? String(now ?? '') : '',
    );
    setPlaces(type === 'POSTED' ? { KUPUJEMPRODAJEM: '' } : {});
  }

  function togglePlace(platform: Platform) {
    setPlaces((current) => {
      const next = { ...current };
      if (platform in next) delete next[platform];
      else next[platform] = '';
      return next;
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!open) return;
    const type = open;
    const chosen = PLATFORM_KEYS.filter((platform) => platform in places).map((platform) => ({
      platform,
      url: places[platform] ?? '',
    }));
    action.run(
      () => recordEvent(itemId, { type, date: day, price: amount, postings: chosen }),
      format(m.toast.event, { event: m.market.events[type] }),
      () => setOpen(null),
    );
  }

  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[0.95rem] sm:grid-cols-3">
        <Fact label={m.market.added}>{dateTime(createdAt, { long: true })}</Fact>
        <Fact label={m.market.updated}>{dateTime(updatedAt, { long: true })}</Fact>
        {listingAt && <Fact label={m.market.written}>{dateTime(listingAt, { long: true })}</Fact>}
        {posted && <Fact label={m.market.posted}>{date(posted, { withWeekday: true })}</Fact>}
        {sold && <Fact label={m.market.sold}>{date(sold.date, { withWeekday: true })}</Fact>}
        {days !== null && <Fact label={m.market.onSale}>{plural(m.market.days, days)}</Fact>}
        {sold
          ? sold.price !== null && (
              <Fact label={m.market.soldFor}>
                <span className="text-accent">{price(sold.price)}</span>
              </Fact>
            )
          : now !== null && (
              <Fact label={m.market.priceNow}>
                <span className="text-accent">{price(now)}</span>
              </Fact>
            )}
        {first !== null && first !== (sold ? sold.price : now) && posted && (
          <Fact label={m.market.firstPrice}>
            <s className="text-muted">{price(first)}</s>
          </Fact>
        )}
      </dl>

      {open ? (
        <form onSubmit={submit} noValidate className="grid gap-4 rounded-2xl bg-paper p-4">
          <p className="text-[1.02rem] font-bold">{m.market.actions[open]}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="market-date" className={label}>
                {m.market.date}
              </label>
              <input
                id="market-date"
                type="date"
                value={day}
                max={today}
                min={last ? dayValue(last.date) : undefined}
                onChange={(event) => setDay(event.target.value)}
                className={input}
              />
              <p className={hint}>{m.market.dateHint}</p>
            </div>
            {isPriced(open) && (
              <div>
                <label htmlFor="market-price" className={label}>
                  {m.market.priceLabels[open]}
                </label>
                <div className="relative">
                  <input
                    id="market-price"
                    inputMode="numeric"
                    autoComplete="off"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className={`${input} pr-14`}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[0.9rem] text-muted">
                    {m.common.currency}
                  </span>
                </div>
              </div>
            )}
          </div>

          {open === 'POSTED' && (
            <fieldset>
              <legend className={label}>{m.market.where}</legend>
              <p className="mb-2 text-[0.82rem] leading-snug text-muted">{m.market.whereHint}</p>
              <div className="flex flex-wrap gap-2">
                {PLATFORM_KEYS.map((platform) => (
                  <button
                    key={platform}
                    type="button"
                    aria-pressed={platform in places}
                    onClick={() => togglePlace(platform)}
                    className={chip}
                  >
                    {m.market.platforms[platform]}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid gap-3">
                {PLATFORM_KEYS.filter((platform) => platform in places).map((platform) => (
                  <div key={platform}>
                    <label
                      htmlFor={`market-link-${platform}`}
                      className="mb-1 block text-[0.85rem] font-bold"
                    >
                      {format(m.market.linkFor, { platform: m.market.platforms[platform] })}
                    </label>
                    <input
                      id={`market-link-${platform}`}
                      type="url"
                      inputMode="url"
                      autoComplete="off"
                      placeholder="https://"
                      value={places[platform] ?? ''}
                      onChange={(event) =>
                        setPlaces((current) => ({ ...current, [platform]: event.target.value }))
                      }
                      className={input}
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          )}

          <Alert error={action.error} failed={action.failed} />
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={action.pending} className={primaryButton}>
              {action.pending && <Spinner />}
              {m.common.save}
            </button>
            <button type="button" onClick={() => setOpen(null)} className={ghostButton}>
              {m.common.cancel}
            </button>
          </div>
        </form>
      ) : (
        (ordered.length > 0 || status === 'READY') && (
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2">
              {ordered.map((type) => {
                const Icon = ICONS[type];
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => start(type)}
                    className={type === main ? primaryButton : ghostButton}
                  >
                    <Icon size={17} aria-hidden="true" />
                    {m.market.actions[type]}
                  </button>
                );
              })}
              {status === 'READY' && (
                <button
                  type="button"
                  title={m.market.reprocessHint}
                  disabled={action.pending}
                  onClick={() => action.run(() => reprocess(itemId), m.toast.reprocess)}
                  className={ghostButton}
                >
                  <RotateCcw size={17} aria-hidden="true" />
                  {m.market.reprocess}
                </button>
              )}
            </div>
          </div>
        )
      )}
      {!open && <Alert error={action.error} failed={action.failed} />}

      {(postings.length > 0 || ON_MARKET.includes(status)) && (
        <Postings itemId={itemId} postings={postings} />
      )}

      <Block title={m.market.history}>
        <ol className="grid gap-2 text-[0.95rem]">
          {[...sorted].reverse().map((event) => (
            <li key={event.id} className="flex items-baseline justify-between gap-3">
              <span>
                <span className="font-bold">{m.market.events[event.type]}</span>{' '}
                <span className="text-muted">· {date(event.date)}</span>
              </span>
              {event.price !== null && (
                <span className="shrink-0 font-bold tabular-nums">{price(event.price)}</span>
              )}
            </li>
          ))}
          <li>
            <span className="font-bold">{m.market.added}</span>{' '}
            <span className="text-muted">· {date(createdAt)}</span>
          </li>
        </ol>
        {last && !open && (
          <button
            type="button"
            disabled={action.pending}
            onClick={() => action.run(() => undoLastEvent(itemId), m.toast.undone)}
            className="mt-2 -ml-3 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[0.88rem] font-bold text-muted transition hover:bg-sunken hover:text-ink disabled:cursor-progress"
          >
            <Undo2 size={16} aria-hidden="true" />
            {m.market.undo}
          </button>
        )}
      </Block>
    </div>
  );
}

function Postings({ itemId, postings }: { itemId: number; postings: PanelPosting[] }) {
  const { m, format } = useI18n();
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [platform, setPlatform] = useState<Platform>('KUPUJEMPRODAJEM');
  const [url, setUrl] = useState('');
  const action = useMarketAction();

  function edit(posting: PanelPosting | null) {
    action.clear();
    setEditing(posting ? posting.id : 'new');
    setUrl(posting?.url ?? '');
    const unused = PLATFORM_KEYS.find((key) => !postings.some((other) => other.platform === key));
    setPlatform(posting?.platform ?? unused ?? 'OTHER');
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const id = editing === 'new' ? undefined : (editing ?? undefined);
    action.run(
      () => savePosting(itemId, { id, platform, url }),
      m.toast.postingSaved,
      () => setEditing(null),
    );
  }

  const form = (
    <form onSubmit={save} noValidate className="grid gap-3 rounded-2xl bg-paper p-4">
      {editing === 'new' && (
        <div>
          <label htmlFor="posting-platform" className={label}>
            {m.market.where}
          </label>
          <select
            id="posting-platform"
            value={platform}
            onChange={(event) => setPlatform(event.target.value as Platform)}
            className={input}
          >
            {PLATFORM_KEYS.map((key) => (
              <option key={key} value={key}>
                {m.market.platforms[key]}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label htmlFor="posting-url" className={label}>
          {format(m.market.linkFor, { platform: m.market.platforms[platform] })}
        </label>
        <input
          id="posting-url"
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="https://"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          className={input}
        />
      </div>
      <Alert error={action.error} failed={action.failed} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={action.pending} className={primaryButton}>
          {action.pending && <Spinner />}
          {m.common.save}
        </button>
        <button type="button" onClick={() => setEditing(null)} className={ghostButton}>
          {m.common.cancel}
        </button>
      </div>
    </form>
  );

  return (
    <Block title={m.market.postings}>
      <ul className="grid gap-2">
        {postings.map((posting) => {
          const name = m.market.platforms[posting.platform];
          return (
            <li key={posting.id} className="grid gap-2">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-paper py-2 pr-2 pl-4">
                <div className="min-w-0">
                  <p className="font-bold">{name}</p>
                  {posting.url ? (
                    <a
                      href={posting.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[0.9rem] font-semibold text-primary underline underline-offset-2"
                    >
                      {m.market.openAd}
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="text-[0.88rem] text-muted">{m.market.noLink}</span>
                  )}
                </div>
                <div className="flex shrink-0">
                  <button
                    type="button"
                    aria-label={format(m.market.editLink, { platform: name })}
                    onClick={() => edit(posting)}
                    className={iconButton}
                  >
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={format(m.market.removePosting, { platform: name })}
                    disabled={action.pending}
                    onClick={() =>
                      action.run(() => removePosting(itemId, posting.id), m.toast.postingRemoved)
                    }
                    className={iconButton}
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
              {editing === posting.id && form}
            </li>
          );
        })}
      </ul>
      {editing === 'new' ? (
        <div className="mt-2">{form}</div>
      ) : (
        <>
          {editing === null && <Alert error={action.error} failed={action.failed} />}
          <button
            type="button"
            onClick={() => edit(null)}
            className="mt-2 -ml-3 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[0.88rem] font-bold text-muted transition hover:bg-sunken hover:text-ink"
          >
            <Plus size={16} aria-hidden="true" />
            {m.market.addPosting}
          </button>
        </>
      )}
    </Block>
  );
}
