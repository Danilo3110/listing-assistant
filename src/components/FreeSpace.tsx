'use client';

import { useState, useTransition } from 'react';
import { Eraser, LoaderCircle } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { freeSoldPhotos } from '@/lib/storage-actions';
import { ghostButton } from './styles';

type Props = {
  /** What would be deleted, or null when nothing can be. */
  freeable: string | null;
  question: string;
};

/** Asks once more, then deletes the backed-up large photos of sold items. */
export default function FreeSpace({ freeable, question }: Props) {
  const { m, plural } = useI18n();
  const text = m.settings.storage;
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<string | null>(null);

  function free() {
    if (!window.confirm(question)) return;
    startTransition(async () => {
      try {
        setResult(plural(text.freed, await freeSoldPhotos()));
      } catch {
        setResult(m.common.error);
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
              {pending ? (
                <LoaderCircle size={17} aria-hidden="true" className="animate-spin" />
              ) : (
                <Eraser size={17} aria-hidden="true" />
              )}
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
