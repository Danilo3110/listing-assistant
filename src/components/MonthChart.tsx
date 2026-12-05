'use client';

import { useState } from 'react';
import { useI18n } from '@/i18n/client';
import { niceTicks, type MonthTotal } from '@/lib/analytics';

const PLOT = 200;
const AXIS = 28;

/** Earnings per month as columns; the table below repeats the numbers for screen readers. */
export default function MonthChart({ months }: { months: MonthTotal[] }) {
  const { m, price, plural, compact, month, monthYear } = useI18n();
  const [active, setActive] = useState<number | null>(null);
  const ticks = niceTicks(Math.max(...months.map((entry) => entry.earned)));
  const top = ticks.at(-1) || 1;
  const best = months.reduce(
    (found, entry, index) => (entry.earned > (months[found]?.earned ?? 0) ? index : found),
    -1,
  );
  const height = (value: number) => `${(value / top) * 100}%`;
  const describe = (entry: MonthTotal) =>
    `${monthYear(entry.month)}: ${price(entry.earned)}, ${plural(m.analytics.monthSold, entry.count)}`;

  return (
    <figure className="grid gap-3">
      <div className="relative" style={{ height: PLOT + AXIS }}>
        <div aria-hidden="true" className="absolute inset-x-0 top-0" style={{ height: PLOT }}>
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 h-0" style={{ bottom: height(tick) }}>
              <span className="absolute left-0 w-11 -translate-y-1/2 pr-2 text-right text-[0.72rem] text-muted tabular-nums">
                {compact(tick)}
              </span>
              <span className="absolute right-0 left-12 h-px bg-line" />
            </div>
          ))}
        </div>

        <ol className="absolute top-0 right-0 left-12 flex" style={{ height: PLOT }}>
          {months.map((entry, index) => (
            <li key={entry.month} className="relative flex-1">
              <button
                type="button"
                aria-label={describe(entry)}
                onPointerEnter={() => setActive(index)}
                onPointerLeave={(event) => {
                  // A tap ends with pointerleave too: keep its tooltip until the next tap.
                  if (event.pointerType !== 'touch') setActive(null);
                }}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                className="absolute inset-0 cursor-default rounded-md focus-visible:outline-offset-0"
              >
                {entry.earned > 0 && (
                  <span
                    className={`absolute bottom-0 left-1/2 w-[min(24px,60%)] -translate-x-1/2 rounded-t-[4px] bg-chart transition-opacity ${active === index ? 'opacity-75' : ''}`}
                    style={{ height: height(entry.earned) }}
                  />
                )}
              </button>
              {index === best && active !== index && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 pb-1 text-[0.72rem] font-bold whitespace-nowrap text-ink"
                  style={{ bottom: height(entry.earned) }}
                >
                  {compact(entry.earned)}
                </span>
              )}
              {active === index && (
                <div
                  role="presentation"
                  className={`pointer-events-none absolute z-10 mb-2 rounded-xl border border-line bg-surface px-3 py-2 whitespace-nowrap shadow-soft ${
                    index < 2
                      ? 'left-0'
                      : index > months.length - 3
                        ? 'right-0'
                        : 'left-1/2 -translate-x-1/2'
                  }`}
                  style={{ bottom: height(entry.earned) }}
                >
                  <p className="font-extrabold">{price(entry.earned)}</p>
                  <p className="text-[0.8rem] text-muted">
                    {monthYear(entry.month)} · {plural(m.analytics.monthSold, entry.count)}
                  </p>
                </div>
              )}
            </li>
          ))}
        </ol>

        <ol aria-hidden="true" className="absolute right-0 left-12 flex" style={{ top: PLOT + 6 }}>
          {months.map((entry) => (
            <li
              key={entry.month}
              className="flex-1 text-center text-[0.72rem] text-muted max-sm:odd:invisible"
            >
              {month(entry.month)}
            </li>
          ))}
        </ol>
      </div>

      <details className="rounded-xl bg-paper px-4 py-3">
        <summary className="cursor-pointer text-[0.9rem] font-bold">
          {m.analytics.tableView}
        </summary>
        <table className="mt-2 w-full text-[0.9rem]">
          <thead>
            <tr className="text-left text-muted">
              <th scope="col" className="py-1 font-bold">
                {m.analytics.month}
              </th>
              <th scope="col" className="py-1 text-right font-bold">
                {m.analytics.table.earned}
              </th>
              <th scope="col" className="py-1 text-right font-bold">
                {m.analytics.table.sold}
              </th>
            </tr>
          </thead>
          <tbody>
            {months.map((entry) => (
              <tr key={entry.month} className="border-t border-line">
                <td className="py-1.5">{monthYear(entry.month)}</td>
                <td className="py-1.5 text-right tabular-nums">{price(entry.earned)}</td>
                <td className="py-1.5 text-right tabular-nums">{entry.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
