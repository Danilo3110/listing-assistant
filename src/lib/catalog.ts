import type { Category, Condition, Fit, ItemStatus } from '@/generated/prisma/enums';

// Categories, measurements and features, and how they map to KupujemProdajem (KP) form fields.
// Labels live in src/i18n/messages. Type-only Prisma imports keep it safe for Client Components.

/** KP's photo limit per ad. */
export const MAX_PHOTOS = 15;

export const MEASUREMENT_KEYS = [
  // tops
  'chest',
  'shoulders',
  'length',
  'sleeve',
  'collar',
  // trousers
  'waist',
  'outseam',
  'inseam',
  'legOpening',
  // shoes
  'insole',
  'shaftHeight',
  // bags
  'height',
  'width',
  'depth',
  'volume',
  // belts
  'beltLength',
  'beltWidth',
] as const;
export type MeasurementKey = (typeof MEASUREMENT_KEYS)[number];

/** A bag's volume is in litres, everything else in centimetres. */
export function measurementUnit(key: MeasurementKey): 'cm' | 'l' {
  return key === 'volume' ? 'l' : 'cm';
}

/** Form checkboxes for things buyers ask about that photos don't always show. */
export const FEATURE_KEYS = [
  'waterproof',
  'windproof',
  'membrane',
  'down',
  'insulated',
  'hood',
  'detachableHood',
  'fleece',
  'fullZip',
  'turtleneck',
  'longSleeve',
  'shortSleeve',
  'slimFit',
  'nonIron',
  'quickDry',
  'stretch',
  'braces',
  'gaiters',
  'vents',
  'skiPass',
  'adjustableWaist',
  'manyPockets',
  'reflective',
  'originalBox',
  'laptopSleeve',
  'raincover',
  'hipBelt',
  'touchscreen',
  'receipt',
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export type CategoryGroup = 'top' | 'bottom' | 'shoes' | 'bag' | 'accessory' | 'other';
export const CATEGORY_GROUPS: CategoryGroup[] = [
  'top',
  'bottom',
  'shoes',
  'bag',
  'accessory',
  'other',
];

/** The lists KP's own form uses for size and material. */
type KpList = 'clothing' | 'footwear';

type GroupDefaults = {
  /** Size shortcuts in the form. null: the thing has no size (bags), so size and fit are hidden. */
  sizes: readonly string[] | null;
  /** Which list KP's "Veličina" field uses, if the KP category has the field. */
  kpSizes: KpList | null;
  /** Which list KP's "Materijal" field uses, if the KP category has the field. */
  kpMaterials: KpList | null;
  /** Whether the KP category asks for the colour. */
  kpColor: boolean;
  /** Material shortcuts in the form. */
  materials: readonly string[];
};

type CategoryInfo = GroupDefaults & {
  group: CategoryGroup;
  measurements: readonly MeasurementKey[];
  features: readonly FeatureKey[];
  /** Default KP category; a listing may pick another. */
  kpCategory: string | null;
};

const CLOTHING_SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];

const GROUPS: Record<CategoryGroup, GroupDefaults> = {
  top: {
    sizes: CLOTHING_SIZES,
    kpSizes: 'clothing',
    kpMaterials: 'clothing',
    kpColor: true,
    materials: ['Pamuk', 'Poliester', 'Najlon', 'Vuna', 'Flis', 'Perje i paperje', 'Koža', 'Lan'],
  },
  bottom: {
    sizes: CLOTHING_SIZES,
    kpSizes: 'clothing',
    kpMaterials: 'clothing',
    kpColor: true,
    materials: ['Pamuk', 'Teksas', 'Poliester', 'Najlon', 'Elastin', 'Vuna', 'Lan'],
  },
  shoes: {
    sizes: ['40', '41', '42', '43', '44', '45', '46'],
    kpSizes: 'footwear',
    kpMaterials: 'footwear',
    kpColor: true,
    materials: ['Koža', 'Antilop', 'Nubuk', 'Tekstil', 'Mreža', 'Eko koža', 'Guma'],
  },
  bag: {
    sizes: null,
    kpSizes: null,
    kpMaterials: null,
    kpColor: false,
    materials: ['Najlon', 'Poliester', 'Platno', 'Koža', 'Eko koža'],
  },
  accessory: {
    sizes: ['S', 'M', 'L', 'XL'],
    kpSizes: null,
    kpMaterials: null,
    kpColor: false,
    materials: ['Vuna', 'Pamuk', 'Flis', 'Poliester', 'Koža'],
  },
  other: {
    sizes: CLOTHING_SIZES,
    kpSizes: null,
    kpMaterials: null,
    kpColor: false,
    materials: [],
  },
};

function kind(
  group: CategoryGroup,
  info: Omit<CategoryInfo, 'group' | keyof GroupDefaults> & Partial<GroupDefaults>,
): CategoryInfo {
  return { group, ...GROUPS[group], ...info };
}

const TOP: readonly MeasurementKey[] = ['chest', 'shoulders', 'length', 'sleeve'];
const BOTTOM: readonly MeasurementKey[] = ['waist', 'outseam', 'inseam', 'legOpening'];
const BAG: readonly MeasurementKey[] = ['height', 'width', 'depth', 'volume'];

/** In the order the form shows them, grouped by CategoryGroup. */
export const CATEGORIES: Record<Category, CategoryInfo> = {
  JACKET: kind('top', {
    measurements: TOP,
    features: [
      'waterproof',
      'windproof',
      'membrane',
      'down',
      'insulated',
      'hood',
      'detachableHood',
      'vents',
      'skiPass',
      'manyPockets',
      'receipt',
    ],
    kpCategory: 'Odeća | Muška › Jakne i šuškavci',
  }),
  VEST: kind('top', {
    measurements: ['chest', 'shoulders', 'length'],
    features: ['down', 'insulated', 'waterproof', 'windproof', 'manyPockets', 'receipt'],
    kpCategory: 'Odeća | Muška › Prsluci',
  }),
  HOODIE: kind('top', {
    measurements: TOP,
    features: ['hood', 'fullZip', 'fleece', 'receipt'],
    kpCategory: 'Odeća | Muška › Duksevi i trenerke',
  }),
  SWEATER: kind('top', {
    measurements: TOP,
    features: ['fullZip', 'turtleneck', 'receipt'],
    kpCategory: 'Odeća | Muška › Džemperi i rolke',
  }),
  SHIRT: kind('top', {
    measurements: ['chest', 'shoulders', 'length', 'sleeve', 'collar'],
    features: ['longSleeve', 'shortSleeve', 'slimFit', 'nonIron', 'stretch', 'receipt'],
    kpCategory: 'Odeća | Muška › Košulje',
  }),
  TSHIRT: kind('top', {
    measurements: TOP,
    features: ['shortSleeve', 'longSleeve', 'slimFit', 'quickDry', 'stretch', 'receipt'],
    kpCategory: 'Odeća | Muška › Majice',
  }),
  PANTS: kind('bottom', {
    measurements: BOTTOM,
    features: ['insulated', 'stretch', 'slimFit', 'manyPockets', 'adjustableWaist', 'receipt'],
    kpCategory: 'Odeća | Muška › Pantalone',
  }),
  JEANS: kind('bottom', {
    measurements: BOTTOM,
    features: ['stretch', 'slimFit', 'receipt'],
    // Jeans are usually labelled waist/length in inches, e.g. 32/32.
    sizes: ['30', '31', '32', '33', '34', '36', '38'],
    kpMaterials: null, // KP's jeans category doesn't ask for it
    kpCategory: 'Odeća | Muška › Farmerke',
  }),
  SKI_PANTS: kind('bottom', {
    measurements: BOTTOM,
    features: [
      'waterproof',
      'windproof',
      'membrane',
      'insulated',
      'braces',
      'gaiters',
      'vents',
      'skiPass',
      'adjustableWaist',
      'reflective',
      'receipt',
    ],
    kpCategory: 'Sport i razonoda › Ski oprema | Odela i ostalo',
  }),
  SNEAKERS: kind('shoes', {
    measurements: ['insole'],
    features: ['waterproof', 'membrane', 'originalBox', 'receipt'],
    kpCategory: 'Obuća | Muška › Patike',
  }),
  SHOES: kind('shoes', {
    measurements: ['insole'],
    features: ['waterproof', 'insulated', 'originalBox', 'receipt'],
    kpCategory: 'Obuća | Muška › Cipele',
  }),
  BOOTS: kind('shoes', {
    measurements: ['insole', 'shaftHeight'],
    features: ['waterproof', 'membrane', 'insulated', 'originalBox', 'receipt'],
    kpCategory: 'Obuća | Muška › Čizme',
  }),
  BACKPACK: kind('bag', {
    measurements: BAG,
    features: ['laptopSleeve', 'waterproof', 'raincover', 'hipBelt', 'manyPockets', 'receipt'],
    kpCategory: 'Asesoari › Rančevi',
  }),
  BAG: kind('bag', {
    measurements: BAG,
    features: ['laptopSleeve', 'waterproof', 'manyPockets', 'receipt'],
    kpCategory: 'Asesoari › Muškarci | Torbe',
  }),
  CAP: kind('accessory', {
    measurements: [],
    features: ['insulated', 'windproof', 'receipt'],
    sizes: ['Univerzalna', 'S', 'M', 'L', 'XL'],
    kpCategory: 'Asesoari › Muškarci | Kape, kačketi i šeširi',
  }),
  GLOVES: kind('accessory', {
    measurements: [],
    features: ['waterproof', 'membrane', 'insulated', 'touchscreen', 'receipt'],
    materials: ['Koža', 'Vuna', 'Flis', 'Poliester'],
    kpCategory: 'Asesoari › Muškarci | Šalovi i rukavice',
  }),
  BELT: kind('accessory', {
    measurements: ['beltLength', 'beltWidth'],
    features: ['receipt'],
    sizes: ['85', '90', '95', '100', '105', '110'],
    materials: ['Koža', 'Eko koža', 'Platno'],
    kpCategory: 'Asesoari › Muškarci | Kaiševi',
  }),
  OTHER: kind('other', {
    measurements: [],
    features: ['waterproof', 'insulated', 'receipt'],
    kpCategory: null,
  }),
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [Category, ...Category[]];

export const CONDITION_KEYS: [Condition, ...Condition[]] = [
  'NEW_WITH_TAGS',
  'NEW_WITHOUT_TAGS',
  'WORN_ONCE_OR_TWICE',
  'WORN_EXCELLENT',
];

/** The matching choice in KP's "Stanje" field. */
export const KP_CONDITIONS: Record<Condition, string> = {
  NEW_WITH_TAGS: 'Novo',
  NEW_WITHOUT_TAGS: 'Nekorišćeno (polovno)',
  WORN_ONCE_OR_TWICE: 'Korišćeno (polovno)',
  WORN_EXCELLENT: 'Korišćeno (polovno)',
};

export const FIT_KEYS: [Fit, ...Fit[]] = ['TRUE_TO_SIZE', 'RUNS_SMALL', 'RUNS_LARGE'];

/** KP shows letter sizes with the European number next to them, and has no XS. */
const KP_CLOTHING_SIZES: Record<string, string> = {
  S: 'S (46)',
  '46': 'S (46)',
  M: 'M (48)',
  '48': 'M (48)',
  L: 'L (50)',
  '50': 'L (50)',
  XL: 'XL (52)',
  '52': 'XL (52)',
  XXL: 'XXL (54)',
  '2XL': 'XXL (54)',
  '54': 'XXL (54)',
  '3XL': '3XL+ (56+)',
  XXXL: '3XL+ (56+)',
  '4XL': '3XL+ (56+)',
  '5XL': '3XL+ (56+)',
  '56': '3XL+ (56+)',
  '58': '3XL+ (56+)',
  '60': '3XL+ (56+)',
  UNIVERZALNA: 'Univerzalna',
  UNI: 'Univerzalna',
};

/**
 * The size as KP's form lists it, or null when the KP category has no size field.
 * "l" -> "L (50)", "42,5" -> "42.5" (shoes). Anything else (XS, 34/32) is shown as entered.
 */
export function kpSize(size: string | null, category: Category) {
  const list = CATEGORIES[category].kpSizes;
  if (!size || !list) return null;
  const text = size.trim();
  if (list === 'clothing') return KP_CLOTHING_SIZES[text.toUpperCase()] ?? text;

  const number = Number(text.replace(',', '.'));
  if (!Number.isFinite(number) || number < 37 || number * 2 !== Math.round(number * 2)) return text;
  return number >= 50 ? '50+' : String(number);
}

export const KP_COLORS = [
  'Bela',
  'Bež',
  'Bordo',
  'Braon',
  'Crna',
  'Crvena',
  'Kaki',
  'Kajsija',
  'Krem',
  'Ljubičasta',
  'Mint',
  'Narandžasta',
  'Oker',
  'Plava',
  'Prozirna',
  'Roze',
  'Siva',
  'Srebrna',
  'Teget',
  'Tirkizna',
  'Višebojna',
  'Zelena',
  'Zlatna',
  'Žuta',
] as const;

/** The most common ones, as shortcuts in the form. */
export const COLOR_SHORTCUTS = [
  'Crna',
  'Siva',
  'Bela',
  'Teget',
  'Plava',
  'Zelena',
  'Braon',
  'Bež',
  'Crvena',
  'Višebojna',
];

const KP_MATERIALS: Record<KpList, readonly string[]> = {
  clothing: [
    'Antilop',
    'Bambus',
    'Čipka',
    'Elastin',
    'Flis',
    'Kašmir',
    'Koža',
    'Lan',
    'Lateks',
    'Mreža',
    'Najlon',
    'Neopren',
    'Pamuk (Cotton)',
    'Platno',
    'Pliš',
    'Poliester',
    'Prirodno krzno',
    'Saten',
    'Somot',
    'Svila',
    'Šljokice',
    'Teksas',
    'Tekstil',
    'Til',
    'Viskoza',
    'Veštačka koža',
    'Veštačko krzno',
    'Vuna',
    'Perje i paperje',
  ],
  footwear: [
    'Antilop',
    'Brušena koža (Velur)',
    'Elastin',
    'Flis',
    'Guma',
    'Kombinovani materijali',
    'Koža',
    'Krzno',
    'Mreža',
    'Najlon',
    'Neopren',
    'Nubuk',
    'Pamuk',
    'Platno (Canvas)',
    'Pena',
    'Poliester',
    'PVC koža',
    'Tekstil',
    'Veštačka koža (Eko koža)',
    'Veštačko krzno',
    'Velur',
    'Vuna',
    'Viskoza',
    'Ostalo',
  ],
};

/** Synonyms, including English label terms, for KP materials. */
const MATERIAL_ALIASES: Record<string, string[]> = {
  'Pamuk (Cotton)': ['pamuk'],
  Pamuk: ['cotton'],
  Poliester: ['polyester'],
  Najlon: ['nylon', 'poliamid', 'polyamide'],
  Elastin: ['elastan', 'elastane', 'spandex', 'likra', 'lycra'],
  Vuna: ['wool', 'merino'],
  Flis: ['fleece'],
  Lan: ['linen'],
  Viskoza: ['viscose'],
  Teksas: ['denim', 'džins'],
  Koža: ['leather', 'prava koža'],
  'Veštačka koža': ['eko koža'],
  'Perje i paperje': ['perje', 'paperje', 'down'],
  Guma: ['rubber'],
};

/** Colours that don't change with gender and number: "teget jakna", "teget patike". */
const INVARIABLE_COLORS = new Set([
  'Bež',
  'Bordo',
  'Braon',
  'Kaki',
  'Kajsija',
  'Krem',
  'Mint',
  'Oker',
  'Roze',
  'Teget',
]);

/** Lowercase words without diacritics, separated by single spaces: "Žuta/Crna" -> " zuta crna ". */
function words(text: string) {
  const folded = text
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return ` ${folded.replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

/**
 * The KP options named in free text, in KP's order. Longer names win, so "eko koža" is "Veštačka
 * koža" and not also "Koža".
 */
function findOptions(
  text: string,
  options: readonly string[],
  forms: (option: string) => string[],
) {
  let rest = words(text);
  const candidates = options
    .flatMap((option) => forms(option).map((form) => ({ option, form: words(form) })))
    .sort((a, b) => b.form.length - a.form.length);
  const found = new Set<string>();
  for (const { option, form } of candidates) {
    if (form.trim() && rest.includes(form)) {
      found.add(option);
      rest = rest.split(form).join('  ');
    }
  }
  return options.filter((option) => found.has(option));
}

/** "Crna" also matches "crni" (a backpack), "crne" (shoes), "sa crnim"; "tamnoplava" is "Plava". */
function colorForms(color: string) {
  if (INVARIABLE_COLORS.has(color)) return [color];
  const stem = color.slice(0, -1);
  return ['a', 'i', 'o', 'e', 'im', 'om'].flatMap((ending) => [
    stem + ending,
    `tamno${stem}${ending}`,
    `svetlo${stem}${ending}`,
  ]);
}

function materialForms(material: string) {
  const match = /^(.*?) \((.*)\)$/.exec(material);
  const names = match ? [material, match[1], match[2]] : [material];
  return [...names, ...(MATERIAL_ALIASES[material] ?? [])];
}

/** KP colour choices named in free text: "crna, sive" -> ["Crna", "Siva"]. */
export function kpColors(color: string | null) {
  return color ? findOptions(color, KP_COLORS, colorForms) : [];
}

/**
 * KP's material choices for the label's composition, or [] when the KP category has no material
 * field. "80% pamuk, 20% poliester" -> ["Pamuk (Cotton)", "Poliester"].
 */
export function kpMaterials(material: string | null, category: Category) {
  const list = CATEGORIES[category].kpMaterials;
  return material && list ? findOptions(material, KP_MATERIALS[list], materialForms) : [];
}

export type StatusTone = 'amber' | 'green' | 'blue' | 'orange' | 'gray' | 'dark';

export const STATUS_TONES: Record<ItemStatus, StatusTone> = {
  WAITING: 'amber',
  READY: 'green',
  POSTED: 'blue',
  PAUSED: 'orange',
  REMOVED: 'gray',
  SOLD: 'dark',
};

export const STATUS_KEYS = Object.keys(STATUS_TONES) as [ItemStatus, ...ItemStatus[]];

/** The three stages the list is filtered by: getting it ready, on sale, and done with. */
export const STATUS_GROUPS = {
  prep: ['WAITING', 'READY'],
  selling: ['POSTED', 'PAUSED'],
  done: ['SOLD', 'REMOVED'],
} as const satisfies Record<string, readonly ItemStatus[]>;

export type StatusGroup = keyof typeof STATUS_GROUPS;

export const GROUP_KEYS = Object.keys(STATUS_GROUPS) as [StatusGroup, ...StatusGroup[]];

export function groupOf(status: ItemStatus): StatusGroup {
  return GROUP_KEYS.find((group) =>
    (STATUS_GROUPS[group] as readonly ItemStatus[]).includes(status),
  )!;
}
