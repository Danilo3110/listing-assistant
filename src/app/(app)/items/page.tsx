import type { Metadata } from 'next';
import Link from 'next/link';
import { Camera, ImageOff, MessageSquareText, Plus } from 'lucide-react';
import PhotoImg from '@/components/PhotoImg';
import StatusBadge from '@/components/StatusBadge';
import { primaryButton } from '@/components/styles';
import type { ItemStatus } from '@/generated/prisma/enums';
import { getI18n } from '@/i18n/server';
import { STATUS_KEYS } from '@/lib/catalog';
import { getItemList, getStats, isStatus } from '@/lib/items';
import { currentPrice, daysOnSale, firstPrice, statusSince, today } from '@/lib/market';
import { requireUser } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.items.title };
}

function FilterLink({
  status,
  label,
  active,
  count,
}: {
  status?: ItemStatus;
  label: string;
  active: boolean;
  count: number;
}) {
  return (
    <Link
      href={status ? `/items?status=${status}` : '/items'}
      aria-current={active ? 'page' : undefined}
      className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border-[1.5px] border-line-strong bg-surface px-4 text-[0.9rem] font-bold transition hover:border-primary aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper"
    >
      {label}
      <span className="tabular-nums opacity-70">{count}</span>
    </Link>
  );
}

export default async function ItemsPage({ searchParams }: PageProps<'/items'>) {
  const { status: param } = await searchParams;
  const status = isStatus(param) ? param : undefined;
  const [items, stats, { m, plural, price, rich, format, shortDate, dateTime }, user] =
    await Promise.all([getItemList(status), getStats(), getI18n(), requireUser()]);
  const day = today();
  const waiting = stats.counts.WAITING;
  const summary = [
    plural(m.items.count, stats.total),
    stats.earned > 0 && format(m.items.earned, { amount: price(stats.earned) }),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.7rem]">{m.items.title}</h1>
          <p className="mt-1 text-muted">{stats.total === 0 ? m.items.none : summary}</p>
        </div>
        <Link href="/items/new" className={`${primaryButton} max-lg:hidden`}>
          <Plus size={18} aria-hidden="true" />
          {m.nav.newItem}
        </Link>
      </div>

      {waiting > 0 && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber/20 bg-amber-soft px-4 py-3.5 text-amber">
          <MessageSquareText size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p className="text-[0.95rem]">
            <strong>{plural(m.items.waiting, waiting)}</strong>{' '}
            {user.role === 'owner'
              ? rich(m.items.waitingHelp, { command: <strong>{m.items.command}</strong> })
              : m.items.waitingHelpSelf}
          </p>
        </div>
      )}

      {stats.total > 0 && (
        <nav aria-label={m.items.filters} className="-mx-4 mt-5 overflow-x-auto px-4">
          <div className="flex gap-2 pb-1">
            <FilterLink label={m.items.all} active={!status} count={stats.total} />
            {STATUS_KEYS.map((key) => (
              <FilterLink
                key={key}
                status={key}
                label={m.statuses[key]}
                active={status === key}
                count={stats.counts[key]}
              />
            ))}
          </div>
        </nav>
      )}

      {items.length === 0 ? (
        <div className="mt-8 grid place-items-center rounded-[18px] border border-dashed border-line-strong px-6 py-14 text-center">
          <p className="text-lg font-bold">
            {stats.total === 0 ? m.items.emptyTitle : m.items.emptyFilterTitle}
          </p>
          <p className="mt-1 max-w-sm text-muted">
            {stats.total === 0 ? m.items.emptyText : m.items.emptyFilterText}
          </p>
          {stats.total === 0 && (
            <Link href="/items/new" className={`${primaryButton} mt-5`}>
              <Plus size={18} aria-hidden="true" />
              {m.items.addFirst}
            </Link>
          )}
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
