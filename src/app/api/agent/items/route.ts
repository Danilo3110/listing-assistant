import { AGENT_ITEMS, isAgentRequest, unauthorized } from '@/lib/agent';
import {
  CATEGORIES,
  KP_CONDITIONS,
  kpColors,
  kpMaterials,
  kpSize,
  measurementUnit,
} from '@/lib/catalog';
import { db } from '@/lib/db';
import {
  isStatus,
  readComparables,
  readCustomMeasurements,
  readFeatures,
  readMeasurements,
} from '@/lib/items';
import { sr } from '@/i18n/messages/sr';

// The owner's items for the processing script: everything a listing is written from, with links
// to the original photos. Labels are Serbian whatever the owner's interface language, because
// listings on KupujemProdajem are. ?status=WAITING (default), any other status, or all.
export async function GET(request: Request) {
  if (!isAgentRequest(request)) return unauthorized();

  const url = new URL(request.url);
  const param = url.searchParams.get('status') ?? 'WAITING';
  if (param !== 'all' && !isStatus(param)) {
    return Response.json({ error: 'Unknown status.' }, { status: 400 });
  }

  const items = await db.item.findMany({
    where: { ...AGENT_ITEMS, ...(param === 'all' ? {} : { status: param }) },
    orderBy: { createdAt: 'asc' },
    include: {
      photos: { where: { kind: 'ORIGINAL' }, orderBy: { position: 'asc' } },
      listing: true,
      user: { select: { settings: { omit: { userId: true } } } },
    },
  });

  return Response.json({
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      brand: item.brand,
      model: item.model,
      category: item.category,
      categoryLabel: sr.categories[item.category],
      size: item.size,
      kpSize: kpSize(item.size, item.category),
      fit: item.fit,
      fitLabel: item.fit ? sr.fits[item.fit] : null,
      color: item.color,
      kpColors: kpColors(item.color),
      material: item.material,
      kpMaterials: kpMaterials(item.material, item.category),
      condition: item.condition,
      conditionLabel: item.condition ? sr.conditions[item.condition] : null,
      kpCondition: item.condition ? KP_CONDITIONS[item.condition] : null,
      kpCategory: CATEGORIES[item.category].kpCategory,
      // In cm, except a bag's volume in litres: see unit.
      measurements: Object.entries(readMeasurements(item.measurements)).map(([key, value]) => ({
        key,
        label: sr.measurements[key as keyof typeof sr.measurements].label,
        value,
        unit: measurementUnit(key as keyof typeof sr.measurements),
      })),
      customMeasurements: readCustomMeasurements(item.customMeasurements),
      features: readFeatures(item.features).map((key) => ({ key, label: sr.features[key] })),
      defects: item.defects,
      notes: item.notes,
      productLink: item.productLink,
      purchase: item.purchase,
      // Ticked in KP's form ("Fiksno", "Zamena"), not written in the text.
      priceFixed: item.priceFixed,
      exchange: item.exchange,
      prices: {
        paidNew: item.originalPrice,
        ownerEstimate: item.priceEstimate,
        // Private: helps pick the price, never goes into the listing text.
        lowestAccepted: item.minPrice,
      },
      status: item.status,
      listingOutdated: item.listingOutdated,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      photos: item.photos.map((photo) => ({
        id: photo.id,
        position: photo.position,
        width: photo.width,
        height: photo.height,
        url: `${url.origin}/api/agent/photos/${photo.id}`,
      })),
      listing: item.listing
        ? { ...item.listing, comparables: readComparables(item.listing.comparables) }
        : null,
      settings: item.user.settings,
    })),
  });
}
