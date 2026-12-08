'use client';

import { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import DragHandle, { draggingTile } from './DragHandle';
import { photoUrl } from './PhotoImg';
import { card, hint } from './styles';
import { useDragOrder } from './useDragOrder';

type Props = {
  /** The listing photos left, in order. */
  ids: string[];
  /** Removed ones, kept until saving so they can be brought back. */
  removed: string[];
  disabled: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: (id: string) => void;
  onRestore: () => void;
};

/** The agent's edited photos for the listing: their order on KP and which of them to keep. */
export default function FinalPhotosField({
  ids,
  removed,
  disabled,
  onMove,
  onRemove,
  onRestore,
}: Props) {
  const { m, format, plural } = useI18n();
  const text = m.form.finals;
  const [moved, setMoved] = useState('');
  const order = useDragOrder(ids, onMove, (index) =>
    setMoved(format(m.form.photos.moved, { number: index + 1, count: ids.length })),
  );

  return (
    <section aria-labelledby="finals-title" className={card}>
      <h2 id="finals-title" className="text-lg">
        {text.title}
      </h2>
      <p className={hint}>{text.intro}</p>
      <p aria-live="polite" className="sr-only">
        {moved}
      </p>

      {ids.length > 0 ? (
        <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {ids.map((id, index) => {
            const number = index + 1;
            return (
              <li
                key={id}
                {...order.tileProps(id)}
                className={`relative aspect-[3/4] overflow-hidden rounded-xl bg-sunken transition-transform select-none ${
                  order.dragging === id ? draggingTile : ''
                } ${ids.length > 1 ? 'cursor-grab' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoUrl(id, 'thumb')}
                  alt={format(text.alt, { number })}
                  draggable={false}
                  className="size-full object-cover"
                />
                <DragHandle
                  label={format(text.move, { number })}
                  disabled={disabled || ids.length < 2}
                  {...order.handleProps(id)}
                >
                  {number}
                </DragHandle>
                {index === 0 && (
                  <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-primary px-2 py-0.5 text-[0.72rem] font-bold text-on-primary">
                    {text.cover}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(id)}
                  disabled={disabled}
                  aria-label={format(text.remove, { number })}
                  className="absolute top-1 right-1 grid size-8 cursor-pointer place-items-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-[0.92rem] text-muted">{text.none}</p>
      )}

      {removed.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9rem] font-semibold text-danger">
          {plural(text.removed, removed.length)}
          <button
            type="button"
            onClick={onRestore}
            disabled={disabled}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-2 text-ink underline underline-offset-2"
          >
            <RotateCcw size={15} aria-hidden="true" />
            {text.restore}
          </button>
        </p>
      )}
    </section>
  );
}
