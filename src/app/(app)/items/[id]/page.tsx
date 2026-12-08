import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ChevronDown,
  Download,
  ExternalLink,
  FileArchive,
  MessageSquareText,
  Pencil,
} from 'lucide-react';
import type { ItemStatus } from '@/generated/prisma/enums';
import DeleteItemButton from '@/components/DeleteItemButton';
import { Block } from '@/components/Block';
import ListingText from '@/components/ListingText';
import PhotoImg from '@/components/PhotoImg';
import MarketPanel from '@/components/MarketPanel';
import { GuideProgress, GuideProvider, PostStep, StepLink, StepMark } from '@/components/PostGuide';
import StatusBadge from '@/components/StatusBadge';
import { card, ghostButton } from '@/components/styles';
import { getI18n } from '@/i18n/server';
import type { Translator } from '@/i18n/translator';
import {
  CATEGORIES,
  KP_CONDITIONS,
  kpColors,
  kpMaterials,
  kpSize,
  measurementUnit,
  type MeasurementKey,
} from '@/lib/catalog';
import { getItem, getSettings, type ItemDetails } from '@/lib/items';
import { dayValue, today } from '@/lib/market';
import { suggestCut } from '@/lib/pricing';
import { requireUser } from '@/lib/session';

/** Once it's on the market, the sale is what the owner comes for: it goes above the listing. */
const MARKET_FIRST: ItemStatus[] = ['POSTED', 'PAUSED', 'REMOVED', 'SOLD'];
/** Done with: the listing is folded away. */
const FOLDED: ItemStatus[] = ['SOLD', 'REMOVED'];

export async function generateMetadata({ params }: PageProps<'/items/[id]'>): Promise<Metadata> {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return {};
  const [item, { m }] = await Promise.all([getItem(id), getI18n()]);
  return { title: item.listing?.title || item.name || m.categories[item.category] };
}

function PhotoGrid({
  photos,
  name,
  final,
  t,
}: {
  photos: ItemDetails['photos'];
  name: string;
  final: boolean;
  t: Translator;
}) {
  return (
    <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
      {photos.map((photo, index) => (
        <li key={photo.id} className="relative">
          <a
            href={`/api/photos/${photo.id}`}
            target="_blank"
            rel="noopener"
            className="block aspect-[3/4] overflow-hidden rounded-xl bg-sunken"
          >
            <PhotoImg
              id={photo.id}
              alt={t.format(t.m.item.photoAlt, { name, number: index + 1 })}
              className="size-full object-cover"
            />
          </a>
          <span className="pointer-events-none absolute top-1.5 left-1.5 rounded-full bg-black/60 px-2 text-[0.72rem] font-bold text-white">
            {final && index === 0 ? t.m.item.cover : index + 1}
          </span>
          {final && (
            <a
              href={`/api/photos/${photo.id}?download=1`}
              aria-label={t.format(t.m.item.download, { number: index + 1 })}
              className="absolute right-1.5 bottom-1.5 grid size-8 place-items-center rounded-full bg-surface/90 text-ink shadow transition hover:bg-surface"
            >
              <Download size={16} aria-hidden="true" />
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[0.82rem] font-bold text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default async function ItemPage({ params, searchParams }: PageProps<'/items/[id]'>) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { step } = await searchParams;
  const [item, settings, t, user] = await Promise.all([
    getItem(id),
    getSettings(),
    getI18n(),
    requireUser(),
  ]);
  const { m, price, cm, rich } = t;
  const { listing } = item;
  const info = CATEGORIES[item.category];

  const categoryLabel = m.categories[item.category];
  const heading = listing?.title || item.name || categoryLabel;
  const meta = [categoryLabel, item.size, item.condition && m.conditions[item.condition]]
    .filter(Boolean)
    .join(' · ');
  const measurementEntries = Object.entries(item.measurements) as [MeasurementKey, number][];
  const kpCategory = listing?.kpCategory ?? info.kpCategory;
  // KP's vocabulary where it matches, otherwise the owner's own words.
  const kpColor = info.kpColor ? kpColors(item.color).join(', ') || item.color : null;
  const kpMaterial = info.kpMaterials
    ? kpMaterials(item.material, item.category).join(', ') || item.material
    : null;
  const delivery = [
    settings.pickup && m.listing.kp.pickup,
    settings.shipping && m.listing.kp.shipping,
  ]
    .filter(Boolean)
    .join(', ');
  const kpFields = [
    { label: m.listing.kp.category, value: kpCategory },
    { label: m.listing.kp.condition, value: item.condition && KP_CONDITIONS[item.condition] },
    { label: m.listing.kp.size, value: kpSize(item.size, item.category) },
    { label: m.listing.kp.brand, value: item.brand },
    { label: m.listing.kp.color, value: kpColor },
    { label: m.listing.kp.material, value: kpMaterial },
    { label: m.listing.kp.fixed, value: item.priceFixed && m.common.yes },
    { label: m.listing.kp.exchange, value: item.exchange && m.common.yes },
    { label: m.listing.kp.location, value: settings.city },
    { label: m.listing.kp.delivery, value: delivery },
  ].filter((field) => field.value);
  const command = <strong>{m.items.command}</strong>;
  const day = today();
  const cut = suggestCut(
    {
      status: item.status,
      events: item.events,
      listingPrice: listing?.price ?? null,
      minPrice: item.minPrice,
    },
    day,
  );
  // A written listing not yet on sale: posting it on KP, step by step.
  const guided = item.status === 'READY' && listing !== null;
  const steps = [
    item.finals.length > 0 && 'photos',
    'title',
    kpFields.length > 0 && 'kp',
    'price',
    'description',
    settings.footer && 'footer',
    'post',
  ].filter((value): value is string => Boolean(value));

  const kpForm = kpFields.length > 0 && (
    <Block title={m.listing.kp.title} mark={<StepMark step="kp" />}>
      <p className="mb-3 text-[0.85rem] text-muted">{m.listing.kp.hint}</p>
      <dl className="grid gap-x-6 gap-y-2.5 rounded-xl bg-paper px-4 py-3 text-[0.95rem] sm:grid-cols-2">
        {kpFields.map((field) => (
          <Field key={field.label} label={field.label}>
            {field.value}
          </Field>
        ))}
      </dl>
    </Block>
  );

  const listingBody = (
    <>
      {guided && <GuideProgress />}

      {item.finals.length > 0 ? (
        <Block
          title={m.listing.photos}
          mark={<StepMark step="photos" />}
          action={
            <StepLink
              step="photos"
              href={`/api/items/${item.id}/zip`}
              className={`${ghostButton} min-h-10 px-4 text-[0.88rem]`}
            >
              <FileArchive size={17} aria-hidden="true" />
              {m.listing.zip}
            </StepLink>
          }
        >
          <PhotoGrid photos={item.finals} name={heading} final t={t} />
          <p className="mt-2 text-[0.82rem] text-muted">{m.listing.order}</p>
        </Block>
      ) : (
        listing && <p className="text-[0.92rem] text-muted">{m.listing.noFinals}</p>
      )}

      <ListingText
        key={listing?.updatedAt.toISOString() ?? 'new'}
        itemId={item.id}
        listing={
          listing && {
            title: listing.title,
            description: listing.description,
            price: listing.price,
            priceNote: listing.priceNote,
            comparables: listing.comparables,
            kpCategory: listing.kpCategory,
            ownerEdited: listing.ownerEdited,
          }
        }
        draft={{
          title: item.name,
          description: '',
          price: item.priceEstimate ? String(item.priceEstimate) : '',
          kpCategory: kpCategory ?? '',
        }}
        footer={settings.footer}
        kpFields={kpForm}
      />

      {guided && <PostStep itemId={item.id} price={listing.price} today={dayValue(day)} />}

      {listing?.productUrl && (
        <Block title={m.listing.product}>
          <a
            href={listing.productUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-bold text-primary underline underline-offset-2"
          >
            {listing.productName || m.listing.productPage}
            <ExternalLink size={15} aria-hidden="true" />
          </a>
        </Block>
      )}
    </>
  );

  const listingSection = FOLDED.includes(item.status) ? (
    // The heading is inside the summary, where it's read as part of a button: the section keeps
    // the name, as when it isn't folded.
    <section aria-labelledby="listing-title" className={card}>
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <h2 id="listing-title" className="text-lg">
            {m.listing.title}
          </h2>
          <span className="inline-flex items-center gap-1 text-[0.88rem] font-bold text-muted">
            <span className="group-open:hidden">{m.item.showListing}</span>
            <span className="hidden group-open:inline">{m.item.hideListing}</span>
            <ChevronDown
              size={17}
              aria-hidden="true"
              className="transition group-open:rotate-180"
            />
          </span>
        </summary>
        <div className="mt-5 grid gap-5">{listingBody}</div>
      </details>
    </section>
  ) : (
    <section aria-labelledby="listing-title" className={`${card} grid gap-5`}>
      <h2 id="listing-title" className="text-lg">
        {m.listing.title}
      </h2>
      {listingBody}
    </section>
  );

  const marketSection = (
    <section aria-labelledby="market-title" className={`${card} grid gap-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="market-title" className="text-lg">
          {m.market.title}
        </h2>
        <StatusBadge status={item.status} />
      </div>
      <MarketPanel
        itemId={item.id}
        status={item.status}
        hasListing={listing !== null}
        listingPrice={listing?.price ?? null}
        createdAt={item.createdAt}
        updatedAt={item.updatedAt}
        listingAt={listing?.updatedAt ?? null}
        events={item.events}
        postings={item.postings}
        today={dayValue(day)}
        guided={guided}
        cut={cut}
        openCut={step === 'cut'}
      />
    </section>
  );

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <Link
        href="/items"
        className="inline-flex items-center gap-1.5 text-[0.92rem] font-bold text-muted hover:text-ink"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        {m.item.back}
      </Link>

      <header className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={item.status} />
          <span className="text-[0.9rem] text-muted">{meta}</span>
        </div>
        <h1 className="text-[1.6rem] sm:text-[1.9rem]">{heading}</h1>
      </header>

      {item.status === 'WAITING' && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber/20 bg-amber-soft px-4 py-3.5 text-amber">
          <MessageSquareText size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p className="text-[0.95rem]">
            {item.listingOutdated
              ? m.item.outdated
              : user.role === 'owner'
                ? rich(m.item.waiting, { command })
                : m.item.waitingSelf}
          </p>
        </div>
      )}

      {MARKET_FIRST.includes(item.status) ? (
        <>
          {marketSection}
          {listingSection}
        </>
      ) : (
        <>
          {guided ? (
            <GuideProvider itemId={item.id} version={listing.updatedAt.getTime()} steps={steps}>
              {listingSection}
            </GuideProvider>
          ) : (
            listingSection
          )}
          {marketSection}
        </>
      )}

      <section aria-labelledby="input-title" className={`${card} grid gap-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="input-title" className="text-lg">
            {m.item.input}
          </h2>
          <Link
            href={`/items/${item.id}/edit`}
            className={`${ghostButton} min-h-10 px-4 text-[0.88rem]`}
          >
            <Pencil size={16} aria-hidden="true" />
            {m.common.edit}
          </Link>
        </div>

        {item.originals.length > 0 ? (
          <PhotoGrid photos={item.originals} name={heading} final={false} t={t} />
        ) : (
          <p className="text-[0.92rem] text-muted">{m.item.noPhotos}</p>
        )}
        {item.photos.some((photo) => photo.freedAt) && (
          <p className="text-[0.88rem] text-muted">{m.item.freed}</p>
        )}

        <dl className="grid gap-x-6 gap-y-3 text-[0.95rem] sm:grid-cols-2">
          {item.name && <Field label={m.item.fields.name}>{item.name}</Field>}
          {item.brand && <Field label={m.item.fields.brand}>{item.brand}</Field>}
          {item.model && <Field label={m.item.fields.model}>{item.model}</Field>}
          {item.size && (
            <Field label={m.item.fields.size}>
              {item.size}
              {item.fit && ` · ${m.fits[item.fit]}`}
            </Field>
          )}
          {item.color && <Field label={m.item.fields.color}>{item.color}</Field>}
          {item.material && <Field label={m.item.fields.material}>{item.material}</Field>}
          {item.purchase && <Field label={m.item.fields.purchase}>{item.purchase}</Field>}
          {item.productLink && (
            <Field label={m.item.fields.productLink}>
              <a
                href={item.productLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-1 font-semibold break-all text-primary underline underline-offset-2"
              >
                {new URL(item.productLink).hostname.replace(/^www\./, '')}
                <ExternalLink size={14} aria-hidden="true" className="shrink-0" />
              </a>
            </Field>
          )}
          {measurementEntries.map(([key, value]) => (
            <Field key={key} label={m.measurements[key].label}>
              {cm(value)} {m.common[measurementUnit(key)]}
            </Field>
          ))}
          {item.customMeasurements.map(({ label, cm: value }, index) => (
            <Field key={index} label={label}>
              {cm(value)} {m.common.cm}
            </Field>
          ))}
          {item.priceEstimate && (
            <Field label={m.item.fields.priceEstimate}>{price(item.priceEstimate)}</Field>
          )}
          {item.minPrice && <Field label={m.item.fields.minPrice}>{price(item.minPrice)}</Field>}
          {item.originalPrice && (
            <Field label={m.item.fields.originalPrice}>{price(item.originalPrice)}</Field>
          )}
          {item.priceFixed && <Field label={m.item.fields.priceFixed}>{m.common.yes}</Field>}
          {item.exchange && <Field label={m.item.fields.exchange}>{m.common.yes}</Field>}
        </dl>

        {item.features.length > 0 && (
          <div>
            <p className="text-[0.82rem] font-bold text-muted">{m.item.fields.features}</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {item.features.map((key) => (
                <li
                  key={key}
                  className="rounded-full bg-primary-soft px-3 py-1 text-[0.85rem] font-semibold text-primary"
                >
                  {m.features[key]}
                </li>
              ))}
            </ul>
          </div>
        )}

        {item.defects && (
          <div>
            <p className="text-[0.82rem] font-bold text-muted">{m.item.fields.defects}</p>
            <p className="whitespace-pre-line">{item.defects}</p>
          </div>
        )}

        {item.notes && (
          <div>
            <p className="text-[0.82rem] font-bold text-muted">{m.item.fields.notes}</p>
            <p className="whitespace-pre-line">{item.notes}</p>
          </div>
        )}

        <div className="border-t border-line pt-4">
          <DeleteItemButton itemId={item.id} />
        </div>
      </section>
    </div>
  );
}
