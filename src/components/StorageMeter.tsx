import { getI18n } from '@/i18n/server';
import { freeSpaceSummary } from '@/lib/free-space';
import { requireUser } from '@/lib/session';
import { BLOB_LIMITS, storageUsage } from '@/lib/storage-usage';
import FreeSpace from './FreeSpace';
import { card } from './styles';

/** Share of a limit at which the bar turns amber. */
const WARN_AT = 0.8;

function Meter({
  label,
  value,
  max,
  text,
}: {
  label: string;
  value: number;
  max: number;
  text: string;
}) {
  const share = Math.min(1, value / max);
  const warn = share >= WARN_AT;
  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[0.92rem]">
        <span className="font-bold">{label}</span>
        <span className="text-muted tabular-nums">{text}</span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
        className="h-2.5 overflow-hidden rounded-full bg-sunken"
      >
        <div
          className={`h-full rounded-full ${warn ? 'bg-amber' : 'bg-chart'}`}
          style={{ width: `${Math.max(share * 100, value > 0 ? 1 : 0)}%` }}
        />
      </div>
    </div>
  );
}

/** Photo storage use against the free-plan limits, for the admin. */
export default async function StorageMeter() {
  const user = await requireUser();
  const [usage, summary, { m, format, plural, bytes, compact }] = await Promise.all([
    storageUsage(),
    freeSpaceSummary(user.id),
    getI18n(),
  ]);
  const text = m.admin.storage;
  return (
    <section className={`${card} grid gap-4`} aria-labelledby="storage-title">
      <div>
        <h2 id="storage-title" className="text-lg">
          {text.title}
        </h2>
        <p className="text-[0.92rem] text-muted">{text.intro}</p>
      </div>
      <Meter
        label={text.space}
        value={usage.bytes}
        max={BLOB_LIMITS.bytes}
        text={format(text.of, { used: bytes(usage.bytes), limit: bytes(BLOB_LIMITS.bytes) })}
      />
      <Meter
        label={text.operations}
        value={usage.operations}
        max={BLOB_LIMITS.operationsPerMonth}
        text={format(text.of, {
          used: compact(usage.operations),
          limit: compact(BLOB_LIMITS.operationsPerMonth),
        })}
      />
      <p className="text-[0.88rem] text-muted">{text.note}</p>

      <div className="grid gap-2.5 border-t border-line pt-4">
        <h3 className="font-bold">{text.freeTitle}</h3>
        <FreeSpace
          freeable={
            summary.items > 0
              ? format(text.freeable, {
                  items: plural(text.items, summary.items),
                  size: bytes(summary.bytes),
                })
              : null
          }
          question={format(text.freeConfirm, { size: bytes(summary.bytes) })}
        />
        {summary.notBackedUp > 0 && (
          <p className="text-[0.88rem] text-muted">
            {plural(text.notBackedUp, summary.notBackedUp)}
          </p>
        )}
      </div>
    </section>
  );
}
