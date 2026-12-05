'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CircleAlert, CircleCheck, LoaderCircle, Plus, Trash2 } from 'lucide-react';
import type { Category, Condition } from '@/generated/prisma/enums';
import { useI18n } from '@/i18n/client';
import type { Messages } from '@/i18n/messages/sr';
import {
  CATEGORIES,
  CATEGORY_KEYS,
  CONDITION_KEYS,
  MAX_PHOTOS,
  SIZE_SHORTCUTS,
  type FeatureKey,
  type MeasurementKey,
} from '@/lib/catalog';
import {
  emptyFormValues,
  MAX_CUSTOM_MEASUREMENTS,
  validateItem,
  type ItemErrors,
  type ItemFormValues,
} from '@/lib/item';
import { createItem, updateItem } from '@/lib/item-actions';
import { PhotoFormatError, preparePhoto, UploadError, uploadPhoto } from '@/lib/prepare-photo';
import PhotoField, { type FormPhoto } from './PhotoField';
import { card, chip, fieldError, ghostButton, hint, input, label, primaryButton } from './styles';

type Props = {
  /** Set when editing. Without it the form adds new items, one after another. */
  itemId?: number;
  initialValues: ItemFormValues;
  initialPhotoIds?: string[];
  /** Originals go straight to Vercel Blob (production) instead of through the app. */
  directUpload: boolean;
};

type Notice = { tone: 'error' | 'success'; text: string; href?: string };

const fieldId = (path: string) => `field-${path.replace(/\./g, '-')}`;

function revoke(photo: FormPhoto) {
  if (photo.kind === 'new' && photo.state === 'ready')
    URL.revokeObjectURL(photo.prepared.previewUrl);
  if (photo.kind === 'existing' && photo.previewUrl) URL.revokeObjectURL(photo.previewUrl);
}

/** A message for an upload that failed, in the owner's language. */
function uploadErrorText(error: unknown, m: Messages) {
  if (error instanceof PhotoFormatError) return m.form.photos.cantOpen;
  if (error instanceof UploadError) {
    const known = error.code && error.code in m.photoErrors;
    return known
      ? m.photoErrors[error.code as keyof Messages['photoErrors']]
      : m.photoErrors.failed;
  }
  return m.common.error;
}

function Section({
  id,
  title,
  aside,
  children,
}: {
  id: string;
  title: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className={card}>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 id={`${id}-title`} className="text-lg">
          {title}
        </h2>
        {aside && <span className="text-[0.85rem] font-semibold text-muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

export default function ItemForm({
  itemId,
  initialValues,
  initialPhotoIds = [],
  directUpload,
}: Props) {
  const router = useRouter();
  const { m, format } = useI18n();
  const text = m.form;
  const isEdit = itemId !== undefined;
  const [values, setValues] = useState(initialValues);
  const [photos, setPhotos] = useState<FormPhoto[]>(() =>
    initialPhotoIds.map((id) => ({ key: id, kind: 'existing', id })),
  );
  const [savedId, setSavedId] = useState(itemId);
  const [errors, setErrors] = useState<ItemErrors>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dirty, setDirty] = useState(false);

  // Photo keys come from a counter: crypto.randomUUID() is missing on plain http, which is how
  // a phone opens the dev server over Wi-Fi.
  const keyCounter = useRef(0);
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  // Frees the in-memory previews when the page is left.
  useEffect(() => () => photosRef.current.forEach(revoke), []);

  // Warns before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // After a failed save, focus the first field that needs fixing.
  useEffect(() => {
    if (Object.keys(errors).length === 0) return;
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  function update(patch: Partial<ItemFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setDirty(true);
  }

  function setMeasurement(key: MeasurementKey, value: string) {
    setValues((current) => ({
      ...current,
      measurements: { ...current.measurements, [key]: value },
    }));
    setDirty(true);
  }

  function setCustom(index: number, patch: Partial<{ label: string; cm: string }>) {
    setValues((current) => ({
      ...current,
      customMeasurements: current.customMeasurements.map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    }));
    setDirty(true);
  }

  function toggleFeature(key: FeatureKey) {
    setValues((current) => ({
      ...current,
      features: current.features.includes(key)
        ? current.features.filter((feature) => feature !== key)
        : [...current.features, key],
    }));
    setDirty(true);
  }

  async function addPhotos(files: File[]) {
    const room = MAX_PHOTOS - photosRef.current.length;
    const accepted = files.slice(0, Math.max(0, room));
    if (files.length > accepted.length) {
      setNotice({ tone: 'error', text: format(text.tooManyPhotos, { max: MAX_PHOTOS }) });
    }
    const entries = accepted.map((file) => ({ file, key: `new-${++keyCounter.current}` }));
    setPhotos((current) => [
      ...current,
      ...entries.map(({ key }) => ({ key, kind: 'new', state: 'preparing' }) as const),
    ]);
    setDirty(true);

    // One at a time: decoding several 12 MP photos at once can run a phone out of memory.
    for (const { file, key } of entries) {
      let next: FormPhoto;
      try {
        next = { key, kind: 'new', state: 'ready', prepared: await preparePhoto(file) };
      } catch {
        next = { key, kind: 'new', state: 'error' };
      }
      if (!photosRef.current.some((photo) => photo.key === key)) {
        revoke(next); // removed while it was being prepared
        continue;
      }
      setPhotos((current) => current.map((photo) => (photo.key === key ? next : photo)));
    }
  }

  function removePhoto(key: string) {
    const photo = photos.find((entry) => entry.key === key);
    if (photo) revoke(photo);
    setPhotos((current) => current.filter((entry) => entry.key !== key));
    setDirty(true);
  }

  function resetForNextItem(id: number, name: string) {
    photos.forEach(revoke);
    setPhotos([]);
    setValues(emptyFormValues(values.category));
    setSavedId(undefined);
    setDirty(false);
    setNotice({
      tone: 'success',
      text: name ? format(text.savedNext, { name }) : text.savedNextUnnamed,
      href: `/items/${id}`,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    router.refresh();
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);

    const check = validateItem(values);
    if (check.errors) {
      setErrors(check.errors);
      return;
    }
    if (!savedId && photos.length === 0 && !values.name.trim()) {
      setNotice({ tone: 'error', text: text.needPhotoOrName });
      return;
    }
    if (photos.some((photo) => photo.kind === 'new' && photo.state === 'preparing')) {
      setNotice({ tone: 'error', text: text.waitForPhotos });
      return;
    }
    if (photos.some((photo) => photo.kind === 'new' && photo.state === 'error')) {
      setNotice({ tone: 'error', text: text.removeBroken });
      return;
    }
    setErrors({});

    const pending = photos.flatMap((photo) =>
      photo.kind === 'new' && photo.state === 'ready' ? [photo] : [],
    );
    const keptIds = photos.flatMap((photo) => (photo.kind === 'existing' ? [photo.id] : []));

    try {
      setBusy(text.saving);
      const result = savedId
        ? await updateItem(savedId, values, keptIds, pending.length)
        : await createItem(values);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      setSavedId(result.id);

      for (const [index, photo] of pending.entries()) {
        setBusy(format(text.uploading, { current: index + 1, total: pending.length }));
        const uploaded = await uploadPhoto(result.id, photo.prepared, directUpload);
        // From here on it is a saved photo, so retrying after an error doesn't send it twice.
        setPhotos((current) =>
          current.map((entry) =>
            entry.key === photo.key
              ? {
                  key: entry.key,
                  kind: 'existing',
                  id: uploaded.id,
                  previewUrl: photo.prepared.previewUrl,
                }
              : entry,
          ),
        );
      }

      if (isEdit) {
        setDirty(false);
        router.push(`/items/${result.id}`);
        router.refresh();
      } else {
        resetForNextItem(result.id, values.name.trim());
      }
    } catch (error) {
      setNotice({ tone: 'error', text: uploadErrorText(error, m) });
    } finally {
      setBusy(null);
    }
  }

  const category = CATEGORIES[values.category];
  const fieldProps = (path: string) => ({
    id: fieldId(path),
    'aria-invalid': errors[path] ? true : undefined,
    'aria-describedby': errors[path] ? `${fieldId(path)}-error` : undefined,
  });
  const error = (path: string) =>
    errors[path] ? (
      <p id={`${fieldId(path)}-error`} className={fieldError}>
        {text.errors[errors[path]]}
      </p>
    ) : null;
  const unit = (value: string, wide = false) => (
    <span
      className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-[0.9rem] text-muted ${wide ? 'right-4' : 'right-3'}`}
    >
      {value}
    </span>
  );
  const priceField = (
    path: 'priceEstimate' | 'minPrice' | 'originalPrice',
    title: string,
    note?: string,
  ) => (
    <div>
      <label htmlFor={fieldId(path)} className={label}>
        {title}
      </label>
      <div className="relative">
        <input
          {...fieldProps(path)}
          value={values[path]}
          onChange={(event) => update({ [path]: event.target.value })}
          inputMode="numeric"
          placeholder={text.price.placeholder}
          autoComplete="off"
          className={`${input} pr-14`}
        />
        {unit(m.common.currency, true)}
      </div>
      {note && <p className={hint}>{note}</p>}
      {error(path)}
    </div>
  );

  return (
    <form onSubmit={save} noValidate className="grid gap-4">
      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-[0.95rem] font-semibold ${
            notice.tone === 'error' ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary'
          }`}
        >
          {notice.tone === 'error' ? (
            <CircleAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          ) : (
            <CircleCheck size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          )}
          <p>
            {notice.text}{' '}
            {notice.href && (
              <Link href={notice.href} className="underline underline-offset-2">
                {text.view}
              </Link>
            )}
          </p>
        </div>
      )}

      <PhotoField
        photos={photos}
        group={category.group}
        disabled={busy !== null}
        onAdd={addPhotos}
        onRemove={removePhoto}
      />

      <Section id="about" title={text.about.title}>
        <div className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-[1.4fr_1fr]">
            <div>
              <label htmlFor={fieldId('name')} className={label}>
                {text.about.name}
              </label>
              <input
                {...fieldProps('name')}
                value={values.name}
                onChange={(event) => update({ name: event.target.value })}
                placeholder={text.about.namePlaceholder}
                autoComplete="off"
                className={input}
              />
              {error('name')}
            </div>
            <div>
              <label htmlFor={fieldId('brand')} className={label}>
                {text.about.brand}
              </label>
              <input
                {...fieldProps('brand')}
                value={values.brand}
                onChange={(event) => update({ brand: event.target.value })}
                placeholder={text.about.brandPlaceholder}
                autoComplete="off"
                className={input}
              />
              <p className={hint}>{text.about.brandHint}</p>
              {error('brand')}
            </div>
          </div>

          <div role="group" aria-labelledby="category-label">
            <p id="category-label" className={label}>
              {text.about.category}
            </p>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_KEYS.map((key: Category) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={values.category === key}
                  onClick={() => update({ category: key })}
                  className={chip}
                >
                  {m.categories[key]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor={fieldId('size')} className={label}>
              {text.about.size}
            </label>
            <input
              {...fieldProps('size')}
              value={values.size}
              onChange={(event) => update({ size: event.target.value })}
              placeholder={text.about.sizePlaceholder}
              autoComplete="off"
              className={input}
            />
            <div
              className="mt-2 flex flex-wrap gap-1.5"
              role="group"
              aria-label={text.about.sizeShortcuts}
            >
              {SIZE_SHORTCUTS.map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={values.size === size}
                  onClick={() => update({ size: values.size === size ? '' : size })}
                  className={`${chip} min-h-9 px-3 text-[0.85rem]`}
                >
                  {size}
                </button>
              ))}
            </div>
            {error('size')}
          </div>

          <div role="group" aria-labelledby="condition-label">
            <p id="condition-label" className={label}>
              {text.about.condition}
            </p>
            <div className="flex flex-wrap gap-2">
              {CONDITION_KEYS.map((key: Condition) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={values.condition === key}
                  onClick={() => update({ condition: values.condition === key ? '' : key })}
                  className={chip}
                >
                  {m.conditions[key]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section id="measurements" title={text.measurements.title} aside={m.common.allOptional}>
        <p className="-mt-2 mb-4 text-[0.9rem] text-muted">{text.measurements.intro}</p>

        {category.measurements.length > 0 && (
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            {category.measurements.map((key) => {
              const path = `measurements.${key}`;
              return (
                <div key={key}>
                  <label htmlFor={fieldId(path)} className={label}>
                    {m.measurements[key].label}
                  </label>
                  <div className="relative">
                    <input
                      {...fieldProps(path)}
                      value={values.measurements[key] ?? ''}
                      onChange={(event) => setMeasurement(key, event.target.value)}
                      inputMode="decimal"
                      autoComplete="off"
                      className={`${input} pr-12`}
                    />
                    {unit(m.common.cm, true)}
                  </div>
                  <p className={hint}>{m.measurements[key].hint}</p>
                  {error(path)}
                </div>
              );
            })}
          </div>
        )}

        {values.customMeasurements.length > 0 && (
          <div className="mt-5 grid gap-3">
            <p className={`${label} mb-0`}>{text.measurements.custom}</p>
            {values.customMeasurements.map((row, index) => {
              const labelPath = `customMeasurements.${index}.label`;
              const cmPath = `customMeasurements.${index}.cm`;
              const number = index + 1;
              return (
                <div key={index} className="grid grid-cols-[1fr_7rem_auto] items-start gap-2">
                  <div>
                    <input
                      {...fieldProps(labelPath)}
                      aria-label={format(text.measurements.customName, { number })}
                      value={row.label}
                      onChange={(event) => setCustom(index, { label: event.target.value })}
                      placeholder={text.measurements.customPlaceholder}
                      className={input}
                    />
                    {error(labelPath)}
                  </div>
                  <div>
                    <div className="relative">
                      <input
                        {...fieldProps(cmPath)}
                        aria-label={format(text.measurements.customCm, { number })}
                        value={row.cm}
                        onChange={(event) => setCustom(index, { cm: event.target.value })}
                        inputMode="decimal"
                        className={`${input} pr-10`}
                      />
                      {unit(m.common.cm)}
                    </div>
                    {error(cmPath)}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        customMeasurements: values.customMeasurements.filter((_, i) => i !== index),
                      })
                    }
                    aria-label={format(text.measurements.remove, { number })}
                    className="grid size-12 cursor-pointer place-items-center rounded-xl text-muted transition hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <button
          type="button"
          disabled={values.customMeasurements.length >= MAX_CUSTOM_MEASUREMENTS}
          onClick={() =>
            update({ customMeasurements: [...values.customMeasurements, { label: '', cm: '' }] })
          }
          className={`${ghostButton} mt-5`}
        >
          <Plus size={18} aria-hidden="true" />
          {text.measurements.add}
        </button>
      </Section>

      <Section id="highlights" title={text.highlights.title} aside={m.common.allOptional}>
        <div className="grid gap-5">
          {category.features.length > 0 && (
            <div role="group" aria-labelledby="features-label">
              <p id="features-label" className={label}>
                {text.highlights.features}
              </p>
              <div className="flex flex-wrap gap-2">
                {category.features.map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={values.features.includes(key)}
                    onClick={() => toggleFeature(key)}
                    className={chip}
                  >
                    {m.features[key]}
                  </button>
                ))}
              </div>
              <p className={hint}>{text.highlights.featuresHint}</p>
            </div>
          )}

          <div>
            <label htmlFor={fieldId('defects')} className={label}>
              {text.highlights.defects}
            </label>
            <input
              {...fieldProps('defects')}
              value={values.defects}
              onChange={(event) => update({ defects: event.target.value })}
              placeholder={text.highlights.defectsPlaceholder}
              autoComplete="off"
              className={input}
            />
            <p className={hint}>{text.highlights.defectsHint}</p>
            {error('defects')}
          </div>

          <div>
            <label htmlFor={fieldId('notes')} className={label}>
              {text.highlights.notes}
            </label>
            <textarea
              {...fieldProps('notes')}
              value={values.notes}
              onChange={(event) => update({ notes: event.target.value })}
              rows={4}
              placeholder={text.highlights.notesPlaceholder}
              className={`${input} resize-y`}
            />
            {error('notes')}
          </div>
        </div>
      </Section>

      <Section id="price" title={text.price.title} aside={m.common.optional}>
        <p className="-mt-2 mb-4 text-[0.9rem] text-muted">{text.price.intro}</p>
        <div className="grid gap-5 sm:grid-cols-3">
          {priceField('priceEstimate', text.price.estimate)}
          {priceField('minPrice', text.price.min, text.price.minHint)}
          {priceField('originalPrice', text.price.original)}
        </div>
      </Section>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-1 bg-gradient-to-t from-paper from-70% to-transparent px-1 pt-4 pb-3 md:bottom-0">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy !== null}
            className={`${primaryButton} flex-1 sm:flex-none`}
          >
            {busy && <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />}
            {busy ?? (isEdit ? text.submitEdit : text.submitNew)}
          </button>
          {isEdit && (
            <Link href={`/items/${itemId}`} className={ghostButton}>
              {m.common.cancel}
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}
