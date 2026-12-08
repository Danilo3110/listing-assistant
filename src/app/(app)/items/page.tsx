import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Camera,
  ChevronRight,
  ImageOff,
  MessageSquareText,
  Plus,
  Send,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import HowItWorks from '@/components/HowItWorks';
import PhotoImg from '@/components/PhotoImg';
import StatusBadge from '@/components/StatusBadge';
import { primaryButton } from '@/components/styles';
import { getI18n } from '@/i18n/server';
import { GROUP_KEYS, STATUS_GROUPS, groupOf, type StatusGroup } from '@/lib/catalog';
import { getItemList, isGroup, isStatus } from '@/lib/items';
import { currentPrice, daysOnSale, firstPrice, statusSince, today } from '@/lib/market';
import { suggestCut } from '@/lib/pricing';
import { requireUser } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.items.title };
}

function FilterLink({
  group,
  label,
  active,
  count,
}: {
  group?: StatusGroup;
  label: string;
  active: boolean;
  count: number;
}) {
  return (
    <Link
      href={group ? `/items?group=${group}` : '/items'}
      aria-current={active ? 'page' : undefined}
      className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border-[1.5px] border-line-strong bg-surface px-4 text-[0.9rem] font-bold transition hover:border-primary aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper"
    >
      {label}
      <span className="tabular-nums opacity-70">{count}</span>
    </Link>
  );
}

const TASK_TONES = {
  post: 'bg-primary-soft text-primary',
  cut: 'bg-accent-soft text-accent',
  waiting: 'bg-amber-soft text-amber',
} as const;

/** One kind of thing to do now, with the first few items it's for. */
function Task({
  tone,
  icon: Icon,
  title,
  hint,
  rows,
  more,
}: {
  tone: keyof typeof TASK_TONES;
  icon: LucideIcon;
  title: string;
  hint: React.ReactNode;
  rows: { id: number; href: string; title: string; note?: string }[];
  more?: { href: string; label: string };
}) {
  return (
    <div className="grid min-w-0 content-start gap-2.5 rounded-[18px] border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <span
          className={`grid size-9 shrink-0 place-items-center rounded-full ${TASK_TONES[tone]}`}
        >
          <Icon size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-[1rem]">{title}</h3>
          <p className="text-[0.85rem] leading-snug text-muted">{hint}</p>
        </div>
      </div>
      <ul className="grid">
        {rows.map((row) => (
          <li key={row.id} className="border-t border-line first:border-t-0">
            <Link
              href={row.href}
              className="flex min-h-11 items-center gap-2 py-1.5 font-semibold transition hover:text-primary"
            >
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 break-words">{row.title}</span>
                {row.note && (
                  <span className="block text-[0.82rem] font-normal text-muted">{row.note}</span>
                )}
              </span>
              <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      {more && (
        <Link
          href={more.href}
          className="justify-self-start text-[0.88rem] font-bold text-primary underline-offset-2 hover:underline"
        >
          {more.label}
        </Link>
      )}
    </div>
  );
}

/** Rows shown per task; the rest are behind a link to the filtered list. */
const TASK_ROWS = 3;

export default async function ItemsPage({ searchParams }: PageProps<'/items'>) {
  const params = await searchParams;
  const status = isStatus(params.status) ? params.status : undefined;
  const group = status ? groupOf(status) : isGroup(params.group) ? params.group : undefined;
  const [all, { m, plural, price, rich, format, shortDate, dateTime }, user] = await Promise.all([
    getItemList(),
    getI18n(),
    requireUser(),
  ]);
  const day = today();
  const titleOf = (item: (typeof all)[number]) =>
    item.listing?.title || item.name || m.categories[item.category];

  const counts = Object.fromEntries(
    GROUP_KEYS.map((key) => [
      key,
      all.filter((item) => (STATUS_GROUPS[key] as readonly string[]).includes(item.status)).length,
    ]),
  ) as Record<StatusGroup, number>;
  const earned = all.reduce((sum, item) => sum + (item.soldPrice ?? 0), 0);
  const summary = [
    plural(m.items.count, all.length),
    earned > 0 && format(m.items.earned, { amount: price(earned) }),
  ]
    .filter(Boolean)
    .join(' · ');

  const items = all.filter((item) =>
    status
      ? item.status === status
      : group
        ? (STATUS_GROUPS[group] as readonly string[]).includes(item.status)
        : true,
  );

  // What to do now: post what's written, lower what isn't selling, and process what's new.
  const toPost = all.filter((item) => item.status === 'READY');
  const toCut = all
    .flatMap((item) => {
      const cut = suggestCut({ ...item, listingPrice: item.listing?.price ?? null }, day);
      return cut ? [{ item, cut }] : [];
    })
    .sort((a, b) => b.cut.days - a.cut.days);
  const waiting = all.filter((item) => item.status === 'WAITING');
  const showTasks = !group && (toPost.length > 0 || toCut.length > 0 || waiting.length > 0);
  const moreLink = (count: number, href: string) =>
    count > TASK_ROWS
      ? { href, label: format(m.todo.more, { count: count - TASK_ROWS }) }
      : undefined;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.7rem]">{m.items.title}</h1>
          <p className="mt-1 text-muted">{all.length === 0 ? m.items.none : summary}</p>
        </div>
        <Link href="/items/new" className={`${primaryButton} max-lg:hidden`}>
          <Plus size={18} aria-hidden="true" />
          {m.nav.newItem}
        </Link>
      </div>

      {user.role === 'demo' && all.length > 0 && (
        <div className="mt-5">
          <HowItWorks collapsed />
        </div>
      )}

      {showTasks && (
        <section aria-labelledby="todo-title" className="mt-5 grid gap-3">
          <h2 id="todo-title" className="text-lg">
            {m.todo.title}
          </h2>
          <div className="grid gap-3 lg:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
            {toPost.length > 0 && (
              <Task
                tone="post"
                icon={Send}
                title={format(m.todo.post, { count: toPost.length })}
                hint={m.todo.postHint}
                rows={toPost.slice(0, TASK_ROWS).map((item) => ({
                  id: item.id,
                  href: `/items/${item.id}`,
                  title: titleOf(item),
                  note: item.listing ? price(item.listing.price) : undefined,
                }))}
                more={moreLink(toPost.length, '/items?status=READY')}
              />
            )}
            {toCut.length > 0 && (
              <Task
                tone="cut"
                icon={Tag}
                title={format(m.todo.cut, { count: toCut.length })}
                hint={m.todo.cutHint}
                rows={toCut.slice(0, TASK_ROWS).map(({ item, cut }) => ({
                  id: item.id,
                  href: `/items/${item.id}?step=cut`,
                  title: titleOf(item),
                  note: format(m.todo.cutNote, {
                    days: plural(m.market.days, cut.days),
                    from: price(currentPrice(item.events, item.listing?.price ?? null) ?? 0),
                    to: price(cut.price),
                  }),
                }))}
                more={moreLink(toCut.length, '/items?group=selling')}
              />
            )}
            {waiting.length > 0 && (
              <Task
                tone="waiting"
                icon={MessageSquareText}
                title={format(m.todo.waiting, { count: waiting.length })}
                hint={
                  user.role === 'owner'
                    ? rich(m.todo.waitingHint, { command: <strong>{m.items.command}</strong> })
                    : m.todo.waitingHintSelf
                }
                rows={waiting.slice(0, TASK_ROWS).map((item) => ({
                  id: item.id,
                  href: `/items/${item.id}`,
                  title: titleOf(item),
                  note: item.listingOutdated ? m.todo.outdated : undefined,
                }))}
                more={moreLink(waiting.length, '/items?status=WAITING')}
              />
            )}
          </div>
        </section>
      )}

      {all.length > 0 && (
        <nav aria-label={m.items.filters} className="-mx-4 mt-6 overflow-x-auto px-4">
          <div className="flex gap-2 pb-1">
            <FilterLink label={m.items.all} active={!group} count={all.length} />
            {GROUP_KEYS.map((key) => (
              <FilterLink
                key={key}
                group={key}
                label={m.items.groups[key]}
                active={group === key}
                count={counts[key]}
              />
            ))}
          </div>
        </nav>
      )}
      {status && group && (
        <p className="mt-3 text-[0.92rem] text-muted">
          {format(m.items.only, { status: m.statuses[status] })}{' '}
          <Link
            href={`/items?group=${group}`}
            className="font-bold text-primary underline-offset-2 hover:underline"
          >
            {format(m.items.showGroup, { group: m.items.groups[group] })}
          </Link>
        </p>
      )}

      {all.length === 0 ? (
        <div className="mt-6 grid gap-5">
          <HowItWorks />
          <Link href="/items/new" className={`${primaryButton} justify-self-start`}>
            <Plus size={18} aria-hidden="true" />
            {m.items.addFirst}
          </Link>
        </div>
      ) : items.length === 0 ? (
        <div className="mt-8 grid place-items-center rounded-[18px] border border-dashed border-line-strong px-6 py-14 text-center">
          <p className="text-lg font-bold">{m.items.emptyFilterTitle}</p>
          <p className="mt-1 max-w-sm text-muted">{m.items.emptyFilterText}</p>
        </div>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {items.map((item, index) => {
            const meta = [m.categories[item.category], item.size].filter(Boolean).join(' · ');
            const listingPrice = item.listing?.price ?? null;
            const sold = item.status === 'SOLD';
            const shownPrice = sold ? item.soldPrice : currentPrice(item.events, listingPrice);
            const first = firstPrice(item.events, listingPrice);
            const discounted = !sold && first !== null && shownPrice !== null && shownPrice < first;
            const cut = discounted ? Math.round((1 - shownPrice / first) * 100) : 0;
            const days = sold ? null : daysOnSale(item.events, day);
            const since = statusSince(item.events);
            const sinceText =
              since && item.status !== 'WAITING' && item.status !== 'READY'
                ? format(m.items.since[item.status], { date: shortDate(since) })
                : null;
            return (
              <li key={item.id}>
                <Link
                  href={`/items/${item.id}`}
                  className="group flex h-full flex-col overflow-hidden rounded-[18px] border border-line bg-surface transition hover:border-line-strong hover:shadow-soft"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-sunken">
                    {item.coverId ? (
                      <PhotoImg
                        id={item.coverId}
                        alt=""
                        priority={index < 4}
                        className="size-full object-cover transition duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <span className="grid size-full place-items-center text-muted">
                        <ImageOff size={26} aria-hidden="true" />
                      </span>
                    )}
                    <StatusBadge
                      status={item.status}
                      className="absolute top-2.5 left-2.5 shadow-sm ring-1 ring-black/5"
                    />
                    {cut > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-2.5 left-2.5 rounded-full bg-accent-soft px-2 py-0.5 text-[0.75rem] font-bold text-accent shadow-sm ring-1 ring-black/5"
                      >
                        −{cut}%
                      </span>
                    )}
                    {item.photoCount > 0 && (
                      <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[0.75rem] font-bold text-white backdrop-blur-sm">
                        <Camera size={13} aria-hidden="true" />
                        <span aria-hidden="true">{item.photoCount}</span>
                        <span className="sr-only">{plural(m.items.photos, item.photoCount)}</span>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-3">
                    {/* Always two lines tall, so the rows below line up across a grid row. */}
                    <p className="line-clamp-2 min-h-[2lh] leading-snug font-bold">
                      {item.listing?.title || item.name || meta}
                    </p>
                    <p className="text-[0.85rem] text-muted">{meta}</p>
                    <p className="text-[0.82rem] text-muted">
                      {format(m.items.added, { date: dateTime(item.createdAt) })}
                    </p>
                    {(sinceText || days !== null) && (
                      <p className="text-[0.82rem] font-semibold text-muted">
                        {[sinceText, days !== null && plural(m.items.onSaleFor, days)]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    <div className="@container mt-auto pt-1.5">
                      <div className="flex items-baseline gap-x-2 border-t border-line pt-2.5 leading-6 whitespace-nowrap">
                        {shownPrice === null ? (
                          <span className="text-[0.85rem] text-muted">{m.items.noPrice}</span>
                        ) : (
                          <>
                            <span className="text-[1.02rem] font-extrabold text-accent">
                              {price(shownPrice)}
                            </span>
                            {discounted && (
                              <>
                                <span className="sr-only">
                                  {format(m.items.wasPrice, { amount: price(first) })}
                                </span>
                                {/* A narrow card has room for one price; the cut is on the photo. */}
                                <s
                                  aria-hidden="true"
                                  className="text-[0.8rem] leading-none text-muted @max-[10rem]:hidden"
                                >
                                  {price(first)}
                                </s>
                              </>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
