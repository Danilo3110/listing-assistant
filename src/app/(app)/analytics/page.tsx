import type { Metadata } from 'next';
import Link from 'next/link';
import { ChartColumn, Tag } from 'lucide-react';
import MonthChart from '@/components/MonthChart';
import { card } from '@/components/styles';
import { getI18n } from '@/i18n/server';
import { computeAnalytics, isPeriod, PERIODS } from '@/lib/analytics';
import { getAnalyticsItems } from '@/lib/items';
import { today } from '@/lib/market';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.analytics.title };
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 rounded-[18px] border border-line bg-surface p-4">
      <p className="text-[0.85rem] font-bold text-muted">{label}</p>
      <p className="mt-1 text-[1.45rem] leading-tight font-extrabold">{value}</p>
      {note && <p className="mt-0.5 text-[0.82rem] text-muted">{note}</p>}
    </div>
  );
}

function Fact({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-[0.85rem] font-bold text-muted">{label}</dt>
      <dd className="text-[1.15rem] font-extrabold">{value}</dd>
      {note && <dd className="text-[0.8rem] text-muted">{note}</dd>}
    </div>
  );
}

type BreakdownRow = {
  key: string;
  name: string;
  earned: string;
  /** The table's other columns, in the order of `head`. */
  cells: string[];
  /** The same numbers as one line, for phones. */
  line: string;
};

/**
 * A breakdown by place or by kind. A phone has no room for five columns: one line per row there,
 * details under it, and a table from the sm breakpoint.
 */
function Breakdown({ head, rows }: { head: string[]; rows: BreakdownRow[] }) {
  return (
    <>
      <ul className="grid sm:hidden">
        {rows.map((row) => (
          <li key={row.key} className="border-t border-line py-2.5 first:border-t-0">
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{row.name}</span>
              <span className="font-bold whitespace-nowrap tabular-nums">{row.earned}</span>
            </p>
            <p className="text-[0.85rem] text-muted">{row.line}</p>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-[0.92rem]">
          <thead>
            <tr className="text-left text-[0.82rem] text-muted">
              {head.map((label, index) => (
                <th
                  key={label}
                  scope="col"
                  className={`py-1.5 font-bold ${index > 0 ? 'pl-4 text-right' : ''}`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-t border-line">
                <th scope="row" className="py-2 text-left font-semibold">
                  {row.name}
                </th>
                {row.cells.map((value, index) => (
                  <td key={index} className="py-2 pl-4 text-right whitespace-nowrap tabular-nums">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default async function AnalyticsPage({ searchParams }: PageProps<'/analytics'>) {
  const { period: param } = await searchParams;
  const period = isPeriod(param) ? param : 'all';
  const [items, t] = await Promise.all([getAnalyticsItems(), getI18n()]);
  const { m, price, plural, percent, format } = t;
  const data = computeAnalytics(items, today(), period);
  const text = m.analytics;
  const none = text.none;
  const days = (value: number | null) =>
    value === null ? none : plural(m.market.days, Math.round(value));
  const share = (value: number | null) => (value === null ? none : percent(value));
  const inDays = (value: number | null) =>
    value === null ? undefined : format(text.inDays, { days: days(value) });
  // Nothing posted or sold yet: there's nothing to count in any period.
  const empty = items.every((item) => item.events.length === 0);

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-5">
      <header>
        <h1 className="text-[1.7rem]">{text.title}</h1>
        <p className="mt-1 text-muted">{text.intro}</p>
      </header>

      {empty ? (
        <div className="grid place-items-center rounded-[18px] border border-dashed border-line-strong px-6 py-14 text-center">
          <ChartColumn size={28} aria-hidden="true" className="text-muted" />
          <p className="mt-3 text-lg font-bold">{text.emptyTitle}</p>
          <p className="mt-1 max-w-sm text-muted">{text.emptyText}</p>
        </div>
      ) : (
        <>
          <nav aria-label={text.periodLabel} className="-mx-4 overflow-x-auto px-4">
            <div className="flex w-fit gap-1 rounded-full bg-sunken p-1">
              {PERIODS.map((key) => (
                <Link
                  key={key}
                  href={key === 'all' ? '/analytics' : `/analytics?period=${key}`}
                  aria-current={key === period ? 'page' : undefined}
                  className="inline-flex min-h-10 shrink-0 items-center rounded-full px-4 text-[0.9rem] font-bold whitespace-nowrap text-muted transition hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink aria-[current=page]:shadow-sm"
                >
                  {text.periods[key]}
                </Link>
              ))}
            </div>
          </nav>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile
              label={text.earned}
              value={price(data.earned)}
              note={plural(text.soldItems, data.soldCount)}
            />
            <Tile
              label={text.avgPrice}
              value={data.avgPrice === null ? none : price(Math.round(data.avgPrice))}
            />
            <Tile
              label={text.onSale}
              value={plural(text.soldItems, data.onSaleCount)}
              note={
                data.onSaleValue > 0
                  ? format(text.onSaleValue, { amount: price(data.onSaleValue) })
                  : undefined
              }
            />
            <Tile label={text.avgDays} value={days(data.avgDays)} note={text.daysHint} />
          </div>

          <section aria-labelledby="longest" className={`${card} grid grid-cols-1 gap-3`}>
            <div>
              <h2 id="longest" className="text-lg">
                {text.longest}
              </h2>
              <p className="text-[0.88rem] text-muted">{text.longestHint}</p>
            </div>
            {data.longest.length > 0 ? (
              <ol className="grid">
                {data.longest.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-line py-2.5 first:border-t-0"
                  >
                    <div className="min-w-0 flex-1 basis-56">
                      {/* Two lines at most: KP titles are long, and a phone shows little of one. */}
                      <Link
                        href={`/items/${item.id}`}
                        className="line-clamp-2 font-semibold break-words underline-offset-2 hover:underline"
                      >
                        {item.title || m.categories.OTHER}
                      </Link>
                      <p className="text-[0.85rem] text-muted tabular-nums">
                        {[
                          plural(m.market.days, item.days),
                          item.price !== null && price(item.price),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    {item.cut && (
                      <Link
                        href={`/items/${item.id}?step=cut`}
                        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-[0.88rem] font-bold text-accent transition hover:brightness-95"
                      >
                        <Tag size={15} aria-hidden="true" />
                        {format(m.market.cutTo, { price: price(item.cut.price) })}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-[0.9rem] text-muted">{text.nothingOnSale}</p>
            )}
          </section>

          <section aria-labelledby="by-month" className={`${card} grid grid-cols-1 gap-4`}>
            <div>
              <h2 id="by-month" className="text-lg">
                {text.byMonth}
              </h2>
              <p className="text-[0.88rem] text-muted">{text.byMonthHint[period]}</p>
            </div>
            <MonthChart months={data.months} />
          </section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section
              aria-labelledby="time"
              className={`${card} grid grid-cols-1 content-start gap-4`}
            >
              <h2 id="time" className="text-lg">
                {text.timeTitle}
              </h2>
              <dl className="grid grid-cols-2 gap-4">
                <Fact label={text.avgDays} value={days(data.avgDays)} />
                <Fact label={text.medianDays} value={days(data.medianDays)} />
                <Fact
                  label={text.fullPrice}
                  value={plural(text.soldItems, data.fullPrice.count)}
                  note={inDays(data.fullPrice.avgDays)}
                />
                <Fact
                  label={text.afterCut}
                  value={plural(text.soldItems, data.afterCut.count)}
                  note={inDays(data.afterCut.avgDays)}
                />
                <div className="col-span-2">
                  <Fact
                    label={text.sellThrough}
                    value={
                      data.postedCount === 0
                        ? none
                        : format(text.sellThroughValue, {
                            sold: data.postedSold,
                            posted: data.postedCount,
                            share: percent(data.postedSold / data.postedCount),
                          })
                    }
                    note={text.sellThroughHint}
                  />
                </div>
              </dl>
              <p className="text-[0.82rem] text-muted">{text.daysHint}</p>
            </section>

            <section
              aria-labelledby="prices"
              className={`${card} grid grid-cols-1 content-start gap-4`}
            >
              <h2 id="prices" className="text-lg">
                {text.pricesTitle}
              </h2>
              <dl className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <dt className="text-[0.85rem] font-bold text-muted">{text.firstVsSold}</dt>
                  <dd className="text-[1.15rem] font-extrabold">
                    {data.avgFirst === null || data.avgSold === null
                      ? none
                      : `${price(Math.round(data.avgFirst))} → ${price(Math.round(data.avgSold))}`}
                  </dd>
                </div>
                <Fact label={text.avgDiscount} value={share(data.avgDiscount)} />
                <Fact label={text.withDiscount} value={share(data.discountedShare)} />
                <div className="col-span-2">
                  <Fact
                    label={text.recovered}
                    value={share(data.recovered)}
                    note={text.recoveredHint}
                  />
                </div>
              </dl>
            </section>
          </div>

          {data.byPlatform.length > 0 && (
            <section aria-labelledby="by-place" className={`${card} grid grid-cols-1 gap-3`}>
              <div>
                <h2 id="by-place" className="text-lg">
                  {text.place.title}
                </h2>
                <p className="text-[0.88rem] text-muted">{text.place.hint}</p>
              </div>
              <Breakdown
                head={[
                  text.place.place,
                  text.place.posted,
                  text.table.sold,
                  text.table.earned,
                  text.table.days,
                ]}
                rows={data.byPlatform.map((row) => ({
                  key: row.platform,
                  name: m.market.platforms[row.platform],
                  earned: price(row.earned),
                  cells: [
                    String(row.posted),
                    String(row.sold),
                    price(row.earned),
                    row.avgDays === null ? none : String(Math.round(row.avgDays)),
                  ],
                  line: format(text.place.line, {
                    posted: row.posted,
                    sold: plural(text.monthSold, row.sold),
                    days: days(row.avgDays),
                  }),
                }))}
              />
              {data.unknownPlatform > 0 && (
                <p className="text-[0.82rem] text-muted">
                  {plural(text.place.unknown, data.unknownPlatform)}
                </p>
              )}
            </section>
          )}

          {data.byCategory.length > 0 && (
            <section aria-labelledby="by-kind" className={`${card} grid grid-cols-1 gap-3`}>
              <h2 id="by-kind" className="text-lg">
                {text.categoryTitle}
              </h2>
              <Breakdown
                head={[
                  text.table.kind,
                  text.table.sold,
                  text.table.earned,
                  text.table.days,
                  text.table.discount,
                ]}
                rows={data.byCategory.map((row) => ({
                  key: row.category,
                  name: m.categories[row.category],
                  earned: price(row.earned),
                  cells: [
                    String(row.sold),
                    price(row.earned),
                    row.avgDays === null ? none : String(Math.round(row.avgDays)),
                    share(row.avgDiscount),
                  ],
                  line: format(text.table.line, {
                    sold: plural(text.monthSold, row.sold),
                    days: days(row.avgDays),
                    discount: share(row.avgDiscount),
                  }),
                }))}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
