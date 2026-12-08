'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';
import type { Category, Condition, Fit } from '@/generated/prisma/enums';
import { useI18n } from '@/i18n/client';
import type { Messages } from '@/i18n/messages/sr';
import {
  CATEGORIES,
  CATEGORY_GROUPS,
  CATEGORY_KEYS,
  COLOR_SHORTCUTS,
  CONDITION_KEYS,
  FIT_KEYS,
  MAX_PHOTOS,
  measurementUnit,
  type FeatureKey,
  type MeasurementKey,
} from '@/lib/catalog';
import {
  emptyFormValues,
  hasListValue,
  MAX_CUSTOM_MEASUREMENTS,
  toggleListValue,
  validateItem,
  type ItemErrors,
  type ItemFormValues,
} from '@/lib/item';
import { DEMO_NEW_ITEMS } from '@/lib/demo';
import { createItem, updateItem, type ListingEdit } from '@/lib/item-actions';
import { validateListing, type ListingErrors, type ListingFormValues } from '@/lib/listing';
import type { PhotoEntry } from '@/lib/photo-order';
import {
  createLimiter,
  discardStaged,
  PARALLEL_UPLOADS,
  PhotoFormatError,
  preparePhoto,
  stagePhoto,
  UploadError,
  type PreparedPhoto,
} from '@/lib/prepare-photo';
import FinalPhotosField from './FinalPhotosField';
import ListingFields from './ListingFields';
import PhotoField, { type FormPhoto } from './PhotoField';
import { card, chip, fieldError, ghostButton, hint, input, label, primaryButton } from './styles';
import { Spinner } from './Spinner';
import { useToast } from './Toaster';
import { moveItem } from './useDragOrder';

type Props = {
  /** Set when editing. Without it the form adds new items, one after another. */
  itemId?: number;
  initialValues: ItemFormValues;
  initialPhotoIds?: string[];
  /** Editing: the listing's own photos, in order. */
  initialFinals?: string[];
  /** Editing: the listing text, once it is written. */
  initialListing?: ListingFormValues;
  /** Photos go straight to Vercel Blob (production) instead of through the app. */
  directUpload: boolean;
  /** The public demo account, which can't upload photos. */
  demo?: boolean;
};

const fieldId = (path: string) => `field-${path.replace(/\./g, '-')}`;

function revoke(photo: FormPhoto) {
  if (photo.kind === 'new' && 'prepared' in photo) URL.revokeObjectURL(photo.prepared.previewUrl);
}

function uploadErrorText(
  error: unknown,
  m: Messages,
  format: (text: string, values: Record<string, string | number>) => string,
) {
  if (error instanceof PhotoFormatError) return m.form.photos.cantOpen;
  if (error instanceof UploadError && error.code && error.code in m.photoErrors) {
    return format(m.photoErrors[error.code as keyof Messages['photoErrors']], { max: MAX_PHOTOS });
  }
  return m.photoErrors.failed;
}

function Section({
  id,
  title,
  aside,
  intro,
  children,
}: {
  id: string;
  title: string;
  aside?: string;
  intro?: string;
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
      {intro && <p className="-mt-2 mb-4 text-[0.9rem] text-muted">{intro}</p>}
      {children}
    </section>
  );
}

function Toggle({
  id,
  checked,
  onChange,
  title,
  note,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  note: string;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-line-strong bg-field p-3.5 transition hover:border-primary has-checked:border-primary has-checked:bg-primary-soft"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary"
      />
      <span>
        <span className="block font-bold">{title}</span>
        <span className="block text-[0.82rem] leading-snug text-muted">{note}</span>
      </span>
    </label>
  );
}

export default function ItemForm({
  itemId,
  initialValues,
  initialPhotoIds = [],
  initialFinals = [],
  initialListing,
  directUpload,
  demo = false,
}: Props) {
  const router = useRouter();
  const { m, format } = useI18n();
  const toast = useToast();
  const text = m.form;
  const isEdit = itemId !== undefined;
  const [values, setValues] = useState(initialValues);
  const [photos, setPhotos] = useState<FormPhoto[]>(() =>
    initialPhotoIds.map((id) => ({ key: id, kind: 'existing', id })),
  );
  const [savedId, setSavedId] = useState(itemId);
  const [errors, setErrors] = useState<ItemErrors>({});
  const [busy, setBusy] = useState<'saving' | 'uploading' | null>(null);
  const [dirty, setDirty] = useState(false);
  const [finals, setFinals] = useState(initialFinals);
  const [removedFinals, setRemovedFinals] = useState<string[]>([]);
  const [listing, setListing] = useState(initialListing);
  const [listingErrors, setListingErrors] = useState<ListingErrors>({});

  // Mirrors `photos` so background uploads always see the latest list.
  const photosRef = useRef(photos);
  // Not crypto.randomUUID(): it's missing on plain http, e.g. a phone on the LAN dev server.
  const keyCounter = useRef(0);
  /** Prepares photos one at a time: several 12 MP decodes at once can crash a phone. */
  const prepareChain = useRef<Promise<unknown>>(Promise.resolve());
  const [limit] = useState(() => createLimiter(PARALLEL_UPLOADS));
  /** Running prepare and upload work per photo key; saving waits for it. */
  const tasks = useRef(new Map<string, Promise<void>>());
  const controllers = useRef(new Map<string, AbortController>());
  const removed = useRef(new Set<string>());
  const progressShown = useRef(new Map<string, number>());

  function commit(next: FormPhoto[]) {
    photosRef.current = next;
    setPhotos(next);
  }

  function replacePhoto(key: string, next: FormPhoto) {
    if (removed.current.has(key)) return;
    commit(photosRef.current.map((photo) => (photo.key === key ? next : photo)));
  }

  useEffect(() => {
    const running = controllers.current;
    const gone = removed.current;
    return () => {
      // Photos still being prepared or waiting for a slot must not upload after the form is gone.
      for (const photo of photosRef.current) {
        gone.add(photo.key);
        revoke(photo);
      }
      running.forEach((controller) => controller.abort());
    };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (Object.keys(errors).length === 0 && Object.keys(listingErrors).length === 0) return;
    // Centred: near the bottom, the sticky save bar would cover it.
    const field = document.querySelector<HTMLElement>('[aria-invalid="true"]');
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [errors, listingErrors]);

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

  function updateListing(patch: Partial<ListingFormValues>) {
    setListing((current) => current && { ...current, ...patch });
    setDirty(true);
  }

  function moveFinal(from: number, to: number) {
    setFinals((current) => moveItem(current, from, to));
    setDirty(true);
  }

  function removeFinal(id: string) {
    setFinals((current) => current.filter((entry) => entry !== id));
    setRemovedFinals((current) => [...current, id]);
    setDirty(true);
  }

  /** Back where they were, as near as the new order allows. */
  function restoreFinals() {
    setFinals((current) => {
      const next = [...current];
      for (const id of removedFinals) {
        next.splice(Math.min(initialFinals.indexOf(id), next.length), 0, id);
      }
      return next;
    });
    setRemovedFinals([]);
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

  async function upload(key: string, prepared: PreparedPhoto) {
    replacePhoto(key, { key, kind: 'new', state: 'uploading', prepared, progress: null });
    const controller = new AbortController();
    controllers.current.set(key, controller);
    try {
      const staged = await limit(() => {
        if (removed.current.has(key)) throw new DOMException('Removed', 'AbortError');
        return stagePhoto(prepared, {
          direct: directUpload,
          signal: controller.signal,
          onProgress: (percent) => {
            // Re-render in 5% steps, not on every chunk.
            const step = Math.floor(percent / 5) * 5;
            if (progressShown.current.get(key) === step) return;
            progressShown.current.set(key, step);
            replacePhoto(key, { key, kind: 'new', state: 'uploading', prepared, progress: step });
          },
        });
      });
      if (removed.current.has(key)) discardStaged([staged]);
      else replacePhoto(key, { key, kind: 'new', state: 'uploaded', prepared, staged });
    } catch (error) {
      replacePhoto(key, {
        key,
        kind: 'new',
        state: 'failed',
        prepared,
        error: uploadErrorText(error, m, format),
      });
    } finally {
      controllers.current.delete(key);
      progressShown.current.delete(key);
    }
  }

  function track(key: string, work: Promise<void>) {
    const task = work.finally(() => tasks.current.delete(key));
    tasks.current.set(key, task);
    return task;
  }

  function addPhotos(files: File[]) {
    const room = MAX_PHOTOS - photosRef.current.length;
    const accepted = files.slice(0, Math.max(0, room));
    if (files.length > accepted.length) {
      toast({ tone: 'error', text: format(text.tooManyPhotos, { max: MAX_PHOTOS }) });
    }
    const entries = accepted.map((file) => ({ file, key: `new-${++keyCounter.current}` }));
    commit([
      ...photosRef.current,
      ...entries.map(({ key }) => ({ key, kind: 'new', state: 'preparing' }) as const),
    ]);
    setDirty(true);

    for (const { file, key } of entries) {
      const prepared = prepareChain.current.then(() => preparePhoto(file));
      prepareChain.current = prepared.catch(() => {});
      track(
        key,
        prepared.then(
          (result) => {
            if (removed.current.has(key)) URL.revokeObjectURL(result.previewUrl);
            else return upload(key, result);
          },
          () => replacePhoto(key, { key, kind: 'new', state: 'error' }),
        ),
      );
    }
  }

  function retryPhoto(key: string) {
    const photo = photosRef.current.find((entry) => entry.key === key);
    if (photo?.kind === 'new' && photo.state === 'failed') track(key, upload(key, photo.prepared));
  }

  function movePhoto(from: number, to: number) {
    commit(moveItem(photosRef.current, from, to));
    setDirty(true);
  }

  function removePhoto(key: string) {
    const photo = photosRef.current.find((entry) => entry.key === key);
    if (!photo) return;
    removed.current.add(key);
    controllers.current.get(key)?.abort();
    if (photo.kind === 'new' && photo.state === 'uploaded') discardStaged([photo.staged]);
    revoke(photo);
    commit(photosRef.current.filter((entry) => entry.key !== key));
    setDirty(true);
  }

  function resetForNextItem(id: number, name: string) {
    photosRef.current.forEach(revoke);
    commit([]);
    tasks.current.clear();
    removed.current.clear();
    setValues(emptyFormValues(values.category));
    setSavedId(undefined);
    setDirty(false);
    toast({
      tone: 'success',
      text: name ? format(text.savedNext, { name }) : text.savedNextUnnamed,
      link: { href: `/items/${id}`, label: text.view },
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    router.refresh();
  }

  /** Waits for running uploads, then retries failed ones once. */
  async function finishUploads() {
    while (tasks.current.size > 0) await Promise.all(tasks.current.values());
    const failed = photosRef.current.flatMap((photo) =>
      photo.kind === 'new' && photo.state === 'failed' ? [photo] : [],
    );
    await Promise.all(failed.map((photo) => track(photo.key, upload(photo.key, photo.prepared))));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const fail = (message: string) => toast({ tone: 'error', text: message });

    const listingChanged =
      listing !== undefined && JSON.stringify(listing) !== JSON.stringify(initialListing);
    const check = validateItem(values);
    const listingCheck = listingChanged ? validateListing(listing) : null;
    if (check.errors || listingCheck?.errors) {
      setErrors(check.errors ?? {});
      setListingErrors(listingCheck?.errors ?? {});
      fail(m.toast.checkFields);
      return;
    }
    if (!savedId && photos.length === 0 && !values.name.trim()) {
      fail(text.needPhotoOrName);
      return;
    }
    if (photos.some((photo) => photo.kind === 'new' && photo.state === 'error')) {
      fail(text.removeBroken);
      return;
    }
    setErrors({});
    setListingErrors({});

    const edit: ListingEdit = {};
    if (removedFinals.length > 0 || finals.join() !== initialFinals.join()) {
      edit.finalOrder = finals;
      edit.removedFinals = removedFinals;
    }
    if (listingChanged) edit.listing = listing;

    try {
      if (tasks.current.size > 0 || photos.some((p) => p.kind === 'new' && p.state === 'failed')) {
        setBusy('uploading');
        await finishUploads();
      }
      const current = photosRef.current;
      if (current.some((photo) => photo.kind === 'new' && photo.state === 'failed')) {
        fail(text.uploadFailed);
        return;
      }
      // The form's order, new uploads in their places.
      const entries = current.flatMap((photo): PhotoEntry[] =>
        photo.kind === 'existing' ? [photo.id] : photo.state === 'uploaded' ? [photo.staged] : [],
      );

      setBusy('saving');
      const result = savedId
        ? await updateItem(savedId, values, entries, edit)
        : await createItem(
            values,
            entries.filter((entry) => typeof entry !== 'string'),
          );
      if (!result.ok) {
        if ('errors' in result) {
          setErrors(result.errors);
          fail(m.toast.checkFields);
        } else if ('listingErrors' in result) {
          setListingErrors(result.listingErrors);
          fail(m.toast.checkFields);
        } else if ('photoError' in result) {
          fail(format(m.photoErrors[result.photoError], { max: MAX_PHOTOS }));
        } else fail(format(m.demo.full, { max: DEMO_NEW_ITEMS }));
        return;
      }
      setSavedId(result.id);

      if (isEdit) {
        setDirty(false);
        toast({ tone: 'success', text: m.toast.itemSaved });
        router.push(`/items/${result.id}`);
        router.refresh();
      } else {
        resetForNextItem(result.id, values.name.trim());
      }
    } catch {
      fail(m.common.error);
    } finally {
      setBusy(null);
    }
  }

  const category = CATEGORIES[values.category];
  const newPhotos = photos.filter((photo) => photo.kind === 'new');
  const uploadedCount = newPhotos.filter((photo) => photo.state === 'uploaded').length;
  const busyText =
    busy === 'uploading'
      ? format(text.uploading, { current: uploadedCount, total: newPhotos.length })
      : busy === 'saving'
        ? text.saving
        : null;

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
  const textField = (
    path:
      | 'name'
      | 'brand'
      | 'model'
      | 'size'
      | 'color'
      | 'material'
      | 'productLink'
      | 'purchase'
      | 'defects',
    title: string,
    options: {
      placeholder?: string;
      note?: string;
      inputMode?: 'url';
      children?: React.ReactNode;
    } = {},
  ) => (
    <div>
      <label htmlFor={fieldId(path)} className={label}>
        {title}
      </label>
      <input
        {...fieldProps(path)}
        value={values[path]}
        onChange={(event) => update({ [path]: event.target.value })}
        placeholder={options.placeholder}
        inputMode={options.inputMode}
        autoComplete="off"
        autoCapitalize={options.inputMode === 'url' ? 'none' : undefined}
        className={input}
      />
      {options.children}
      {options.note && <p className={hint}>{options.note}</p>}
      {error(path)}
    </div>
  );
  /** Shortcuts that add or remove a choice in a comma-separated field. */
  const listShortcuts = (path: 'color' | 'material', choices: readonly string[], name: string) =>
    choices.length > 0 && (
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={name}>
        {choices.map((choice) => (
          <button
            key={choice}
            type="button"
            aria-pressed={hasListValue(values[path], choice)}
            onClick={() => update({ [path]: toggleListValue(values[path], choice) })}
            className={`${chip} min-h-9 px-3 text-[0.85rem]`}
          >
            {choice}
          </button>
        ))}
      </div>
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
      {initialFinals.length > 0 && (
        <FinalPhotosField
          ids={finals}
          removed={removedFinals}
          disabled={busy !== null}
          onMove={moveFinal}
          onRemove={removeFinal}
          onRestore={restoreFinals}
        />
      )}

      {listing && (
        <Section id="listing-text" title={text.listing.title} intro={text.listing.intro}>
          <div className="grid gap-5">
            <ListingFields values={listing} errors={listingErrors} onChange={updateListing} />
          </div>
        </Section>
      )}

      <PhotoField
        photos={photos}
        title={initialFinals.length > 0 || listing ? text.photos.yours : undefined}
        group={category.group}
        disabled={busy !== null}
        lockedNote={demo ? m.demo.noPhotos : undefined}
        onAdd={addPhotos}
        onRemove={removePhoto}
        onRetry={retryPhoto}
        onMove={movePhoto}
      />

      <Section id="about" title={text.about.title}>
        <div className="grid gap-5">
          <div role="group" aria-labelledby="category-label">
            <p id="category-label" className={label}>
              {text.about.category}
            </p>
            <div className="grid gap-3">
              {CATEGORY_GROUPS.filter((group) => group !== 'other').map((group) => (
                <div key={group}>
                  <p className="mb-1.5 text-[0.78rem] font-bold tracking-wide text-muted uppercase">
                    {m.categoryGroups[group]}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_KEYS.filter(
                      (key) =>
                        CATEGORIES[key].group === group ||
                        (group === 'accessory' && CATEGORIES[key].group === 'other'),
                    ).map((key: Category) => (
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
              ))}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-[1.4fr_1fr]">
            {textField('name', text.about.name, { placeholder: text.about.namePlaceholder })}
            {textField('brand', text.about.brand, {
              placeholder: text.about.brandPlaceholder,
              note: text.about.brandHint,
            })}
          </div>

          {category.sizes && (
            <div className="grid gap-5 sm:grid-cols-2">
              {textField('size', text.about.size, {
                placeholder: text.about.sizePlaceholder[category.group],
                children: (
                  <div
                    className="mt-2 flex flex-wrap gap-1.5"
                    role="group"
                    aria-label={text.about.sizeShortcuts}
                  >
                    {category.sizes.map((size) => (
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
                ),
              })}
              <div role="group" aria-labelledby="fit-label">
                <p id="fit-label" className={label}>
                  {text.about.fit}
                </p>
                <div className="flex flex-wrap gap-2">
                  {FIT_KEYS.map((key: Fit) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={values.fit === key}
                      onClick={() => update({ fit: values.fit === key ? '' : key })}
                      className={chip}
                    >
                      {m.fits[key]}
                    </button>
                  ))}
                </div>
                <p className={hint}>{text.about.fitHint}</p>
              </div>
            </div>
          )}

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

          <div className="grid gap-5 sm:grid-cols-2">
            {textField('color', text.about.color, {
              placeholder: text.about.colorPlaceholder,
              note: text.about.colorHint,
              children: listShortcuts('color', COLOR_SHORTCUTS, text.about.colorShortcuts),
            })}
            {textField('material', text.about.material, {
              placeholder: text.about.materialPlaceholder,
              note: text.about.materialHint,
              children: listShortcuts('material', category.materials, text.about.materialShortcuts),
            })}
          </div>
        </div>
      </Section>

      <Section
        id="measurements"
        title={text.measurements.title}
        aside={m.common.allOptional}
        intro={text.measurements.intro[category.group]}
      >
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
                    {unit(m.common[measurementUnit(key)], true)}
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

          {textField('defects', text.highlights.defects, {
            placeholder: text.highlights.defectsPlaceholder,
            note: text.highlights.defectsHint,
          })}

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

      <Section
        id="product"
        title={text.product.title}
        aside={m.common.allOptional}
        intro={text.product.intro}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          {textField('model', text.product.model, { placeholder: text.product.modelPlaceholder })}
          {textField('purchase', text.product.purchase, {
            placeholder: text.product.purchasePlaceholder,
          })}
          <div className="sm:col-span-2">
            {textField('productLink', text.product.link, {
              placeholder: text.product.linkPlaceholder,
              note: text.product.linkHint,
              inputMode: 'url',
            })}
          </div>
        </div>
      </Section>

      <Section
        id="price"
        title={text.price.title}
        aside={m.common.optional}
        intro={text.price.intro}
      >
        <div className="grid gap-5 sm:grid-cols-3">
          {priceField('priceEstimate', text.price.estimate)}
          {priceField('minPrice', text.price.min, text.price.minHint)}
          {priceField('originalPrice', text.price.original)}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Toggle
            id={fieldId('priceFixed')}
            checked={values.priceFixed}
            onChange={(checked) => update({ priceFixed: checked })}
            title={text.price.fixed}
            note={text.price.fixedHint}
          />
          <Toggle
            id={fieldId('exchange')}
            checked={values.exchange}
            onChange={(checked) => update({ exchange: checked })}
            title={text.price.exchange}
            note={text.price.exchangeHint}
          />
        </div>
      </Section>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-1 bg-gradient-to-t from-paper from-70% to-transparent px-1 pt-4 pb-7 lg:bottom-0 lg:pb-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy !== null}
            className={`${primaryButton} flex-1 sm:flex-none`}
          >
            {busy && <Spinner />}
            {busyText ?? (isEdit ? text.submitEdit : text.submitNew)}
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
