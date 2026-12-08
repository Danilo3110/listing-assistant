'use client';

import { useState, useTransition } from 'react';
import { Eraser } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { freeSoldPhotos } from '@/lib/storage-actions';
import { ghostButton } from './styles';
import { BusyIcon } from './Spinner';
import { useToast } from './Toaster';

type Props = {
  /** What would be deleted, or null when nothing can be. */
  freeable: string | null;
  question: string;
};

/** Asks once more, then deletes the backed-up large photos of sold items. */
export default function FreeSpace({ freeable, question }: Props) {
  const { m, plural } = useI18n();
  const text = m.admin.storage;
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<string | null>(null);
  const toast = useToast();

  function free() {
    if (!window.confirm(question)) return;
    startTransition(async () => {
      try {
        const message = plural(text.freed, await freeSoldPhotos());
        setResult(message);
        toast({ tone: 'success', text: message });
      } catch {
        setResult(m.common.error);
        toast({ tone: 'error', text: m.common.error });
      }
    });
  }

  return (
    <>
      <p className={`text-[0.92rem] ${freeable ? '' : 'text-muted'}`}>
        {freeable ?? text.nothingToFree}
      </p>
      {(freeable || result) && (
        <div className="flex flex-wrap items-center gap-3">
          {freeable && (
            <button type="button" onClick={free} disabled={pending} className={ghostButton}>
              <BusyIcon icon={Eraser} busy={pending} size={17} />
              {text.free}
            </button>
          )}
          <p role="status" className="text-[0.9rem] font-semibold text-muted">
            {result}
          </p>
        </div>
      )}
    </>
  );
}
