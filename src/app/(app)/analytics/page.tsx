import type { Metadata } from 'next';
import Link from 'next/link';
import { ChartColumn } from 'lucide-react';
import MonthChart from '@/components/MonthChart';
import { card } from '@/components/styles';
import { getI18n } from '@/i18n/server';
import { computeAnalytics } from '@/lib/analytics';
import { getAnalyticsItems } from '@/lib/items';
import { today } from '@/lib/market';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.analytics.title };
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-[18px] border border-line bg-surface p-4">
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

export default async function AnalyticsPage() {
  const [items, t] = await Promise.all([getAnalyticsItems(), getI18n()]);
  const { m, price, plural, percent, format } = t;
  const data = computeAnalytics(items, today());
  const text = m.analytics;
  const none = text.none;
  const days = (value: number | null) =>
    value === null ? none : plural(m.market.days, Math.round(value));
  const share = (value: number | null) => (value === null ? none : percent(value));

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <header>
        <h1 className="text-[1.7rem]">{text.title}</h1>
        <p className="mt-1 text-muted">{text.intro}</p>
      </header>

      {data.soldCount === 0 && data.onSaleCount === 0 ? (
        <div className="grid place-items-center rounded-[18px] border border-dashed border-line-strong px-6 py-14 text-center">
          <ChartColumn size={28} aria-hidden="true" className="text-muted" />
          <p className="mt-3 text-lg font-bold">{text.emptyTitle}</p>
          <p className="mt-1 max-w-sm text-muted">{text.emptyText}</p>
        </div>
      ) : (
        <>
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

          <section aria-labelledby="by-month" className={`${card} grid gap-4`}>
            <div>
              <h2 id="by-month" className="text-lg">
                {text.byMonth}
              </h2>
              <p className="text-[0.88rem] text-muted">{text.byMonthHint}</p>
            </div>
            <MonthChart months={data.months} />
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section aria-labelledby="time" className={`${card} grid content-start gap-4`}>
              <h2 id="time" className="text-lg">
                {text.timeTitle}
              </h2>
              <dl className="grid grid-cols-2 gap-4">
                <Fact label={text.avgDays} value={days(data.avgDays)} />
                <Fact label={text.medianDays} value={days(data.medianDays)} />
              </dl>
              <p className="text-[0.82rem] text-muted">{text.daysHint}</p>
              <div className="border-t border-line pt-4">
                <h3 className="text-[0.95rem]">{text.longest}</h3>
                {data.longest.length > 0 ? (
                  <>
                    <ol className="mt-2 grid gap-1.5">
                      {data.longest.map((item) => (
                        <li key={item.id} className="flex items-baseline justify-between gap-3">
                          <Link
                            href={`/items/${item.id}`}
                            className="min-w-0 truncate font-semibold underline-offset-2 hover:underline"
                          >
                            {item.title || m.categories.OTHER}
                          </Link>
                          <span className="shrink-0 text-[0.9rem] text-muted tabular-nums">
                            {plural(m.market.days, item.days)}
                          </span>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-2 text-[0.82rem] text-muted">{text.longestHint}</p>
                  </>
                ) : (
                  <p className="mt-1 text-[0.9rem] text-muted">{text.nothingOnSale}</p>
                )}
              </div>
            </section>

            <section aria-labelledby="prices" className={`${card} grid content-start gap-4`}>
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

          {data.byCategory.length > 0 && (
            <section aria-labelledby="by-kind" className={`${card} grid gap-3`}>
              <h2 id="by-kind" className="text-lg">
                {text.categoryTitle}
              </h2>
              <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[32rem] text-[0.92rem]">
                  <thead>
                    <tr className="text-left text-[0.82rem] text-muted">
                      <th scope="col" className="py-1.5 font-bold">
                        {text.table.kind}
                      </th>
                      <th scope="col" className="py-1.5 text-right font-bold">
                        {text.table.sold}
                      </th>
                      <th scope="col" className="py-1.5 text-right font-bold">
                        {text.table.earned}
                      </th>
                      <th scope="col" className="py-1.5 text-right font-bold">
                        {text.table.days}
                      </th>
                      <th scope="col" className="py-1.5 text-right font-bold">
                        {text.table.discount}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byCategory.map((row) => (
                      <tr key={row.category} className="border-t border-line">
                        <th scope="row" className="py-2 text-left font-semibold">
                          {m.categories[row.category]}
                        </th>
                        <td className="py-2 text-right tabular-nums">{row.sold}</td>
                        <td className="py-2 text-right tabular-nums">{price(row.earned)}</td>
                        <td className="py-2 text-right tabular-nums">
                          {row.avgDays === null ? none : Math.round(row.avgDays)}
                        </td>
                        <td className="py-2 text-right tabular-nums">{share(row.avgDiscount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
