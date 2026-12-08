'use client';

import { createContext, useContext, useMemo, useState, useSyncExternalStore } from 'react';
import { Check, Send } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { recordEvent } from '@/lib/market-actions';
import type { MarketErrorCode } from '@/lib/market';
import { Block } from './Block';
import { hint, input, label, primaryButton } from './styles';
import { Spinner } from './Spinner';
import { useToast } from './Toaster';

// Posting a written listing on KP, step by step in KP's order. Ticks are kept in localStorage,
// so they survive the phone reloading the page while the owner is in the KP app.

type Guide = {
  steps: string[];
  done: Set<string>;
  mark: (...steps: string[]) => void;
  toggle: (step: string) => void;
  clear: () => void;
};

const GuideContext = createContext<Guide | null>(null);

/** The guide, inside its provider; null elsewhere, so copy buttons work the same without one. */
export function useGuide() {
  return useContext(GuideContext);
}

const CHANGED = 'post-guide';

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function read(key: string) {
  try {
    return localStorage.getItem(key) ?? '[]';
  } catch {
    return '[]';
  }
}

function write(key: string, value: string[] | null) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    // Private mode: the ticks just won't outlive the page.
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** Posted: the ticks of every version of the item's listing go. */
function forget(itemId: number) {
  try {
    const prefix = `post-guide:${itemId}:`;
    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index));
    for (const key of keys) if (key?.startsWith(prefix)) localStorage.removeItem(key);
  } catch {
    // Private mode: the ticks just won't outlive the page.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function GuideProvider({
  itemId,
  version,
  steps,
  children,
}: {
  itemId: number;
  /** When the listing was last written: a rewritten one starts with no ticks. */
  version: number;
  steps: string[];
  children: React.ReactNode;
}) {
  const key = `post-guide:${itemId}:${version}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => '[]',
  );
  const guide = useMemo<Guide>(() => {
    let saved: unknown = [];
    try {
      saved = JSON.parse(raw);
    } catch {
      saved = [];
    }
    const done = new Set(Array.isArray(saved) ? saved.filter((step) => steps.includes(step)) : []);
    const save = (next: Set<string>) => write(key, [...next]);
    return {
      steps,
      done,
      mark: (...marked) => {
        if (marked.some((step) => !done.has(step))) save(new Set([...done, ...marked]));
      },
      toggle: (step) => {
        const next = new Set(done);
        if (!next.delete(step)) next.add(step);
        save(next);
      },
      clear: () => forget(itemId),
    };
  }, [itemId, key, raw, steps]);
  return <GuideContext value={guide}>{children}</GuideContext>;
}

/** "3 of 7" and a bar, above the steps. */
export function GuideProgress() {
  const guide = useGuide();
  const { m, format } = useI18n();
  if (!guide) return null;
  // The last step is posting itself: once that's saved, the item is on sale and the guide is gone.
  const total = guide.steps.length - 1;
  const count = guide.steps.filter((step) => guide.done.has(step)).length;
  return (
    <div className="grid gap-2 rounded-2xl bg-primary-soft px-4 py-3 text-primary">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-bold">{m.guide.title}</p>
        <p className="text-[0.88rem] font-bold tabular-nums">
          {format(m.guide.progress, { count, total })}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={m.guide.title}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={count}
        className="h-1.5 overflow-hidden rounded-full bg-primary/15"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${(count / total) * 100}%` }}
        />
      </div>
      <p className="text-[0.85rem] leading-snug text-ink">{m.guide.intro}</p>
    </div>
  );
}

/**
 * The step's number, or a tick once done; tapping it ticks a step that has nothing to copy.
 * A fixed one is only a number: its step is done by its own button.
 */
export function StepMark({ step, fixed = false }: { step: string; fixed?: boolean }) {
  const guide = useGuide();
  const { m, format } = useI18n();
  if (!guide) return null;
  const number = guide.steps.indexOf(step) + 1;
  if (number === 0) return null;
  const done = guide.done.has(step);
  if (fixed) {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-full border-[1.5px] border-line-strong text-[0.85rem] font-extrabold tabular-nums">
        {number}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={format(m.guide.mark, { number })}
      onClick={() => guide.toggle(step)}
      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] border-line-strong text-[0.85rem] font-extrabold text-ink tabular-nums transition hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary"
    >
      {done ? <Check size={16} aria-hidden="true" /> : number}
    </button>
  );
}

/** A link that also ticks its step, such as downloading the photos. */
export function StepLink({
  step,
  ...props
}: { step: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  const guide = useGuide();
  return (
    <a
      {...props}
      onClick={(event) => {
        props.onClick?.(event);
        guide?.mark(step);
      }}
    />
  );
}

/** The last step: the ad's link and price, then the item is on sale. */
export function PostStep({
  itemId,
  price: listingPrice,
  today,
}: {
  itemId: number;
  price: number;
  /** Today in Belgrade, from the server. */
  today: string;
}) {
  const guide = useGuide();
  const { m, format } = useI18n();
  const toast = useToast();
  const [url, setUrl] = useState('');
  const [amount, setAmount] = useState(String(listingPrice));
  const [error, setError] = useState<MarketErrorCode | 'failed' | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result = await recordEvent(itemId, {
        type: 'POSTED',
        date: today,
        price: amount,
        postings: [{ platform: 'KUPUJEMPRODAJEM', url }],
      });
      if (result.ok) {
        guide?.clear();
        toast({ tone: 'success', text: m.guide.posted });
        // The sale now comes first on the page, above the listing this form was under.
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setError(result.error);
        toast({ tone: 'error', text: m.market.errors[result.error] });
      }
    } catch {
      setError('failed');
      toast({ tone: 'error', text: m.common.error });
    } finally {
      setPending(false);
    }
  }

  return (
    <Block title={m.guide.postTitle} mark={<StepMark step="post" fixed />}>
      <form onSubmit={submit} noValidate className="grid gap-4 rounded-2xl bg-paper p-4">
        <p className="text-[0.92rem]">{m.guide.postText}</p>
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <div>
            <label htmlFor="guide-link" className={label}>
              {format(m.market.linkFor, { platform: m.market.platforms.KUPUJEMPRODAJEM })}
            </label>
            <input
              id="guide-link"
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              aria-invalid={error === 'link' || undefined}
              className={input}
            />
            <p className={hint}>{m.guide.linkHint}</p>
          </div>
          <div>
            <label htmlFor="guide-price" className={label}>
              {m.market.priceLabels.POSTED}
            </label>
            <div className="relative">
              <input
                id="guide-price"
                inputMode="numeric"
                autoComplete="off"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                aria-invalid={error === 'price' || undefined}
                className={`${input} pr-14`}
              />
              <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[0.9rem] text-muted">
                {m.common.currency}
              </span>
            </div>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-[0.9rem] font-semibold text-danger">
            {error === 'failed' ? m.common.error : m.market.errors[error]}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? <Spinner /> : <Send size={17} aria-hidden="true" />}
            {m.market.actions.POSTED}
          </button>
          <p className="text-[0.82rem] leading-snug text-muted">{m.guide.otherPlaces}</p>
        </div>
      </form>
    </Block>
  );
}
