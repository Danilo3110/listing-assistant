'use client';

import type { ItemStatus } from '@/generated/prisma/enums';
import { useI18n } from '@/i18n/client';
import { STATUS_TONES, type StatusTone } from '@/lib/catalog';

const TONES: Record<StatusTone, string> = {
  amber: 'bg-amber-soft text-amber',
  green: 'bg-primary-soft text-primary',
  blue: 'bg-blue-soft text-blue',
  orange: 'bg-accent-soft text-accent',
  gray: 'bg-sunken text-muted',
  dark: 'bg-ink text-paper',
};

export default function StatusBadge({
  status,
  className = '',
}: {
  status: ItemStatus;
  className?: string;
}) {
  const { m } = useI18n();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.78rem] font-bold whitespace-nowrap ${TONES[STATUS_TONES[status]]} ${className}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {m.statuses[status]}
    </span>
  );
}
