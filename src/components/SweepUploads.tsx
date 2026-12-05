'use client';

import { useState, useTransition } from 'react';
import { Eraser } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { sweepUnsavedUploads } from '@/lib/storage-actions';
import { ghostButton } from './styles';
import { BusyIcon } from './Spinner';

/** Deletes unsaved uploads left from before they were recorded. */
export default function SweepUploads() {
  const { m, plural } = useI18n();
  const text = m.admin.sweep;
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<string | null>(null);

  function sweep() {
    startTransition(async () => {
      try {
        const deleted = await sweepUnsavedUploads();
        setResult(deleted > 0 ? plural(text.done, deleted) : text.nothing);
      } catch {
        setResult(m.common.error);
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={sweep} disabled={pending} className={ghostButton}>
        <BusyIcon icon={Eraser} busy={pending} size={17} />
        {text.button}
      </button>
      <p role="status" className="text-[0.9rem] font-semibold text-muted">
        {result}
      </p>
    </div>
  );
}
