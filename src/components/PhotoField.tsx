'use client';

import { useRef, useState } from 'react';
import { Check, CircleAlert, ImagePlus, RotateCw, X } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { MAX_PHOTOS, type CategoryGroup } from '@/lib/catalog';
import type { PreparedPhoto, StagedPhoto } from '@/lib/prepare-photo';
import { card, hint } from './styles';
import { Spinner } from './Spinner';
import { photoUrl } from './PhotoImg';
import DragHandle, { draggingTile } from './DragHandle';
import { useDragOrder } from './useDragOrder';

/** New photos upload in the background once prepared; saving the item only registers them. */
export type FormPhoto =
  | { key: string; kind: 'existing'; id: string }
  | { key: string; kind: 'new'; state: 'preparing' }
  | { key: string; kind: 'new'; state: 'error' }
  | {
      key: string;
      kind: 'new';
      state: 'uploading';
      prepared: PreparedPhoto;
      /** 0–100, or null when the browser doesn't report it. */
      progress: number | null;
    }
  | { key: string; kind: 'new'; state: 'uploaded'; prepared: PreparedPhoto; staged: StagedPhoto }
  | { key: string; kind: 'new'; state: 'failed'; prepared: PreparedPhoto; error: string };

type Props = {
  photos: FormPhoto[];
  /** "Your photos" when the listing has photos of its own. */
  title?: string;
  group: CategoryGroup;
  disabled: boolean;
  /** Why photos can't be added at all, e.g. in the demo account. */
  lockedNote?: string;
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
  onRetry: (key: string) => void;
  onMove: (from: number, to: number) => void;
};

function previewOf(photo: FormPhoto) {
  if (photo.kind === 'existing') return photoUrl(photo.id, 'thumb');
  return 'prepared' in photo ? photo.prepared.previewUrl : null;
}

export default function PhotoField({
  photos,
  title,
  group,
  disabled,
  lockedNote,
  onAdd,
  onRemove,
  onRetry,
  onMove,
}: Props) {
  const { m, format } = useI18n();
  const text = m.form.photos;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [moved, setMoved] = useState('');
  const order = useDragOrder(
    photos.map((photo) => photo.key),
    onMove,
    (index) => setMoved(format(text.moved, { number: index + 1, count: photos.length })),
  );
  const full = photos.length >= MAX_PHOTOS;

  function handleFiles(list: FileList | null) {
    if (list && list.length > 0) onAdd([...list]);
    if (inputRef.current) inputRef.current.value = ''; // lets the same file be picked again
  }

  return (
    <section aria-labelledby="photos-title" className={card}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="photos-title" className="text-lg">
          {title ?? text.title}
        </h2>
        <span className="text-[0.88rem] font-semibold text-muted" aria-live="polite">
          {photos.length} / {MAX_PHOTOS}
        </span>
      </div>

      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled && !full && !lockedNote) handleFiles(event.dataTransfer.files);
        }}
        className={`flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed p-4 transition has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-disabled:cursor-not-allowed has-disabled:opacity-60 ${
          dragging
            ? 'border-primary bg-primary-soft'
            : 'border-line-strong bg-paper hover:border-primary'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          disabled={disabled || full || lockedNote !== undefined}
          onChange={(event) => handleFiles(event.target.files)}
          className="sr-only"
        />
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-on-primary">
          <ImagePlus size={22} aria-hidden="true" />
        </span>
        <span>
          <span className="block font-bold">
            {full ? format(text.full, { max: MAX_PHOTOS }) : text.add}
          </span>
          <span className="block text-[0.86rem] text-muted">{lockedNote ?? text.help}</span>
        </span>
      </label>

      {photos.length > 1 && <p className={hint}>{text.order}</p>}
      <p aria-live="polite" className="sr-only">
        {moved}
      </p>
      {photos.length > 0 && (
        <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {photos.map((photo, index) => {
            const src = previewOf(photo);
            const number = index + 1;
            const state = photo.kind === 'new' ? photo.state : 'saved';
            return (
              <li
                key={photo.key}
                {...order.tileProps(photo.key)}
                className={`relative aspect-[3/4] overflow-hidden rounded-xl bg-sunken transition-transform select-none ${
                  order.dragging === photo.key ? draggingTile : ''
                } ${photos.length > 1 ? 'cursor-grab' : ''}`}
              >
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={src}
                    alt={format(text.alt, { number })}
                    draggable={false}
                    className={`size-full object-cover transition ${state === 'uploading' ? 'opacity-70' : ''}`}
                  />
                ) : state === 'error' ? (
                  <span className="flex size-full flex-col items-center justify-center gap-1 p-2 text-center text-[0.75rem] font-semibold text-danger">
                    <CircleAlert size={20} aria-hidden="true" />
                    {text.cantOpen}
                  </span>
                ) : (
                  <span className="grid size-full place-items-center text-muted">
                    <Spinner size={22} />
                    <span className="sr-only">{text.preparing}</span>
                  </span>
                )}

                {photo.kind === 'new' && photo.state === 'uploading' && (
                  <span className="absolute inset-x-0 bottom-0 grid gap-1 bg-gradient-to-t from-black/70 to-transparent px-2 pt-4 pb-1.5 text-[0.72rem] font-bold text-white">
                    <span className="flex items-center gap-1">
                      <Spinner size={12} />
                      {photo.progress === null
                        ? text.uploading
                        : format(text.uploadingPercent, { percent: photo.progress })}
                    </span>
                    <span className="h-1 overflow-hidden rounded-full bg-white/30">
                      <span
                        className="block h-full rounded-full bg-white transition-[width]"
                        style={{ width: `${photo.progress ?? 15}%` }}
                      />
                    </span>
                  </span>
                )}

                {photo.kind === 'new' && photo.state === 'uploaded' && (
                  <span
                    className="absolute right-1.5 bottom-1.5 grid size-6 place-items-center rounded-full bg-primary text-on-primary shadow"
                    title={text.uploaded}
                  >
                    <Check size={14} aria-hidden="true" />
                    <span className="sr-only">{text.uploaded}</span>
                  </span>
                )}

                {photo.kind === 'new' && photo.state === 'failed' && (
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/60 p-2 text-center text-[0.72rem] font-semibold text-white">
                    <span>{photo.error}</span>
                    <button
                      type="button"
                      onClick={() => onRetry(photo.key)}
                      disabled={disabled}
                      aria-label={format(text.retry, { number })}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-[0.8rem] font-bold text-black"
                    >
                      <RotateCw size={14} aria-hidden="true" />
                      {text.retryShort}
                    </button>
                  </span>
                )}

                {photos.length > 1 ? (
                  <DragHandle
                    label={format(text.move, { number })}
                    disabled={disabled}
                    {...order.handleProps(photo.key)}
                  >
                    {number}
                  </DragHandle>
                ) : (
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-black/60 px-2 text-[0.72rem] font-bold text-white">
                    {number}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(photo.key)}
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
      )}

      <details className="group mt-4 rounded-xl bg-paper px-4 py-3">
        <summary className="cursor-pointer text-[0.92rem] font-bold">{text.tips}</summary>
        <p className={hint}>{m.photoTips.basics}</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[0.9rem]">
          {m.photoTips[group].map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ol>
      </details>
    </section>
  );
}
