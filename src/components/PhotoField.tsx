'use client';

import { useRef, useState } from 'react';
import { CircleAlert, ImagePlus, LoaderCircle, X } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { MAX_PHOTOS, type CategoryGroup } from '@/lib/catalog';
import type { PreparedPhoto } from '@/lib/prepare-photo';
import { card, hint } from './styles';

export type FormPhoto =
  | { key: string; kind: 'existing'; id: string; previewUrl?: string }
  | { key: string; kind: 'new'; state: 'preparing' }
  | { key: string; kind: 'new'; state: 'ready'; prepared: PreparedPhoto }
  | { key: string; kind: 'new'; state: 'error' };

type Props = {
  photos: FormPhoto[];
  group: CategoryGroup;
  disabled: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
};

function previewOf(photo: FormPhoto) {
  if (photo.kind === 'existing') return photo.previewUrl ?? `/api/photos/${photo.id}?size=thumb`;
  if (photo.state === 'ready') return photo.prepared.previewUrl;
  return null;
}

export default function PhotoField({ photos, group, disabled, onAdd, onRemove }: Props) {
  const { m, format } = useI18n();
  const text = m.form.photos;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const full = photos.length >= MAX_PHOTOS;

  function handleFiles(list: FileList | null) {
    if (list && list.length > 0) onAdd([...list]);
    if (inputRef.current) inputRef.current.value = ''; // lets the same file be picked again
  }

  return (
    <section aria-labelledby="photos-title" className={card}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="photos-title" className="text-lg">
          {text.title}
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
          if (!disabled && !full) handleFiles(event.dataTransfer.files);
        }}
        className={`flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed p-4 transition has-disabled:cursor-not-allowed has-disabled:opacity-60 ${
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
          disabled={disabled || full}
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
          <span className="block text-[0.86rem] text-muted">{text.help}</span>
        </span>
      </label>

      {photos.length > 0 && (
        <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {photos.map((photo, index) => {
            const src = previewOf(photo);
            const failed = photo.kind === 'new' && photo.state === 'error';
            return (
              <li
                key={photo.key}
                className="relative aspect-[3/4] overflow-hidden rounded-xl bg-sunken"
              >
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={src}
                    alt={format(text.alt, { number: index + 1 })}
                    className="size-full object-cover"
                  />
                ) : failed ? (
                  <span className="flex size-full flex-col items-center justify-center gap-1 p-2 text-center text-[0.75rem] font-semibold text-danger">
                    <CircleAlert size={20} aria-hidden="true" />
                    {text.cantOpen}
                  </span>
                ) : (
                  <span className="grid size-full place-items-center text-muted">
                    <LoaderCircle size={22} aria-hidden="true" className="animate-spin" />
                    <span className="sr-only">{text.preparing}</span>
                  </span>
                )}
                <span className="absolute top-1.5 left-1.5 rounded-full bg-black/60 px-2 text-[0.72rem] font-bold text-white">
                  {index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => onRemove(photo.key)}
                  disabled={disabled}
                  aria-label={format(text.remove, { number: index + 1 })}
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
