import { plural, type Plural } from '../types';

// Serbian is the source language: its shape is the type every other language must match.

export const sr = {
  meta: {
    title: 'Od slika do gotovog oglasa',
    description:
      'Slikaš, izmeriš i dodaš par teza, a dobiješ gotov oglas za polovnu garderobu: naslov, opis, predlog cene i sređene slike.',
  },

  common: {
    price: '{amount} din',
    currency: 'din',
    cm: 'cm',
    save: 'Sačuvaj',
    cancel: 'Otkaži',
    edit: 'Izmeni',
    copy: 'Kopiraj',
    copied: 'Kopirano',
    copyManually: 'Označi i kopiraj ručno',
    loading: 'Učitavam…',
    optional: 'opciono',
    allOptional: 'sve opciono',
    saved: 'Sačuvano',
    error: 'Nešto nije u redu, pokušaj ponovo.',
  },

  nav: {
    menu: 'Glavni meni',
    items: 'Stvari',
    newItem: 'Nova stvar',
    settings: 'Podešavanja',
    signIn: 'Prijava',
    signOut: 'Odjava',
  },

  prefs: {
    language: 'Jezik',
    languageNames: { sr: 'Srpski', en: 'English' },
    theme: 'Tema',
    themes: { system: 'Tema: kao uređaj', light: 'Tema: svetla', dark: 'Tema: tamna' },
  },

  categories: {
    JACKET: 'Jakna',
    VEST: 'Prsluk',
    HOODIE: 'Duks',
    SWEATER: 'Džemper',
    SKI_PANTS: 'Ski pantalone',
    PANTS: 'Pantalone',
    OTHER: 'Ostalo',
  },

  conditions: {
    NEW_WITH_TAGS: 'Novo sa etiketom',
    NEW_WITHOUT_TAGS: 'Novo, bez etikete',
    WORN_ONCE_OR_TWICE: 'Nošeno 1–2 puta',
    WORN_EXCELLENT: 'Nošeno, odlično stanje',
  },

  statuses: {
    WAITING: 'Čeka obradu',
    READY: 'Oglas spreman',
    POSTED: 'Objavljeno',
    SOLD: 'Prodato',
  },

  measurements: {
    chest: {
      label: 'Pazuh – pazuh',
      hint: 'Zakopčano i položeno ravno: širina ispod rukava, s kraja na kraj.',
    },
    shoulders: { label: 'Ramena', hint: 'Od ramenog šava do ramenog šava.' },
    length: { label: 'Dužina', hint: 'Pozadi, od kragne do donjeg ruba.' },
    sleeve: {
      label: 'Rukav',
      hint: 'Od ramenog šava do kraja manžetne. Bez ramenog šava: od kragne, pa napiši u napomeni.',
    },
    waist: { label: 'Pojas', hint: 'Zakopčano i ravno: s kraja na kraj, ne obim.' },
    outseam: { label: 'Spoljna dužina', hint: 'Sa strane, od vrha pojasa do kraja nogavice.' },
    inseam: { label: 'Unutrašnja dužina', hint: 'Od međunožja do kraja nogavice.' },
    legOpening: { label: 'Nogavica', hint: 'Širina otvora nogavice na dnu, ravno.' },
  },

  features: {
    waterproof: 'Vodootporna',
    windproof: 'Ne propušta vetar',
    down: 'Perje / paperje',
    insulated: 'Postavljena, topla',
    hood: 'Kapuljača',
    detachableHood: 'Kapuljača se skida',
    fleece: 'Flis iznutra',
    fullZip: 'Rajsferšlus celom dužinom',
    turtleneck: 'Rolka',
    braces: 'Tregeri',
    gaiters: 'Gamašne protiv snega',
    vents: 'Ventilacioni otvori',
    skiPass: 'Džep za ski pas',
    adjustableWaist: 'Podesiv struk',
    stretch: 'Elastična tkanina',
    manyPockets: 'Mnogo džepova',
    reflective: 'Reflektujući detalji',
    receipt: 'Imam račun',
  },

  photoTips: {
    basics:
      'Dnevno svetlo kraj prozora, bez blica. Jednobojna pozadina, stvar na vešalici ili položena ravno. Telefon drži pravo i ostavi malo prostora oko ivica.',
    top: [
      'Cela stvar spreda, zakopčana (biće naslovna)',
      'Cela stvar pozadi',
      'Etiketa s brendom i veličinom',
      'Etiketa sa sastavom (obično unutra, sa strane)',
      'Kapuljača, kragna ili rajsferšlus izbliza',
      'Postava iznutra',
      'Tkanina izbliza, na dnevnom svetlu',
      'Manžetne i donji rub (pokazuju stanje)',
      'Na sebi u ogledalu, bez lica (nije obavezno, ali kupcima najviše znači)',
      'Mana izbliza, ako je ima',
    ],
    bottom: [
      'Cele pantalone spreda (biće naslovna)',
      'Cele pantalone pozadi',
      'Etiketa s brendom i veličinom',
      'Etiketa sa sastavom',
      'Pojas, rajsferšlus ili tregeri',
      'Džepovi i detalji (kod ski pantalona: gamašne unutra)',
      'Tkanina izbliza',
      'Kolena i dno nogavica (pokazuju stanje)',
      'Na sebi u ogledalu, bez lica (nije obavezno, ali kupcima najviše znači)',
      'Mana izbliza, ako je ima',
    ],
    other: [
      'Cela stvar spreda (biće naslovna)',
      'Cela stvar pozadi ili sa strane',
      'Etiketa s brendom i veličinom',
      'Etiketa sa sastavom',
      'Najvažniji detalji izbliza',
      'Mesta koja pokazuju stanje',
      'Na sebi u ogledalu, bez lica (nije obavezno, ali kupcima najviše znači)',
      'Mana izbliza, ako je ima',
    ],
  },

  landing: {
    badge: 'Za polovnu garderobu',
    title: 'Od slika do gotovog oglasa',
    intro:
      'Slikaš stvar telefonom, izmeriš par mera i dodaš nekoliko teza. Dobiješ naslov, opis, predlog cene i sređene slike, spremne za oglas.',
    signIn: 'Prijavi se',
    github: 'Kod na GitHubu',
    private: 'Privatna aplikacija: stvari, slike i oglasi vidljivi su samo vlasniku.',
    stepsTitle: 'Kako radi',
    step: 'Korak {number}',
    steps: [
      {
        title: 'Slikaš i izmeriš',
        text: 'Do 10 slika sa telefona, mere koje zavise od vrste stvari i par teza o tome šta da se istakne. Sva polja su opciona.',
      },
      {
        title: 'Oglas se piše sam',
        text: 'Claude čita etikete, pronalazi isti proizvod, proverava cene sličnih oglasa, piše naslov i opis i kadrira slike.',
      },
      {
        title: 'Objaviš i pratiš',
        text: 'Kopiraš tekst jednim dodirom, preuzmeš poređane slike i pratiš svaku stvar do prodaje.',
      },
    ],
    preview: {
      cover: '1 · naslovna',
      price: '6.500 din',
      title: 'Muška zimska jakna, vodootporna, vel. L, kao nova',
      text: 'Nošena dvaput. Pazuh–pazuh 61 cm, dužina 76 cm, rukav 66 cm. Odgovara za 178–185 cm…',
      copyTitle: 'Kopiraj naslov',
      copyDescription: 'Kopiraj opis',
    },
    footer: 'Next.js, TypeScript, Tailwind CSS, Prisma i Vercel Blob.',
  },

  login: {
    title: 'Prijava',
    intro: 'Tvoje stvari i oglasi vidljivi su samo tebi.',
    email: 'Email',
    password: 'Lozinka',
    submit: 'Prijavi se',
    errors: {
      missing: 'Upiši email i lozinku.',
      credentials: 'Pogrešan email ili lozinka.',
    },
  },

  items: {
    title: 'Moje stvari',
    none: 'Još ništa nije uneto.',
    count: plural('{count} stvar', '{count} stvari', '{count} stvari'),
    earned: 'prodato za {amount}',
    waiting: plural(
      '{count} stvar čeka obradu.',
      '{count} stvari čekaju obradu.',
      '{count} stvari čeka obradu.',
    ),
    waitingHelp:
      'Kad završiš unos, u chatu sa Claude-om napiši {command}: dobićeš naslov, opis, predlog cene i sređene slike.',
    command: '„obradi“',
    filters: 'Filter po statusu',
    all: 'Sve',
    emptyTitle: 'Počni od prve stvari',
    emptyText: 'Slikaj je, izmeri par mera i dodaj kratku napomenu. Ostalo se radi pri obradi.',
    emptyFilterTitle: 'Nema stvari sa ovim statusom',
    emptyFilterText: 'Izaberi drugi filter iznad.',
    addFirst: 'Dodaj prvu stvar',
    photos: plural('{count} slika', '{count} slike', '{count} slika'),
  },

  item: {
    back: 'Moje stvari',
    waiting: 'Oglas još nije napisan. U chatu sa Claude-om napiši {command}, ili ga napiši sam.',
    outdated:
      'Stvar je menjana posle pisanja oglasa, pa čeka ponovnu obradu. Ispod je prethodna verzija oglasa.',
    input: 'Tvoj unos',
    noPhotos: 'Nema slika.',
    photoAlt: '{name}, slika {number}',
    cover: '1 · naslovna',
    download: 'Preuzmi sliku {number}',
    fields: {
      name: 'Naziv',
      brand: 'Brend',
      originalPrice: 'Plaćeno novo',
      priceEstimate: 'Moja procena',
      minPrice: 'Najmanje što prihvatam',
      features: 'Detalji',
      defects: 'Mane',
      notes: 'Napomena',
    },
    delete: 'Obriši',
    deleteConfirm: 'Obrisati stvar i sve njene slike?',
    deleteYes: 'Da, obriši',
    deleteNo: 'Ne',
  },

  listing: {
    title: 'Oglas',
    zip: 'Preuzmi sve slike (.zip)',
    order:
      'Ovim redom ih postavi u oglas. Na telefonu dodirni sliku, zadrži prst i izaberi „Sačuvaj sliku“.',
    noFinals: 'Sređene slike još nisu dodate. Do tada možeš da koristiš svoje slike ispod.',
    titleLabel: 'Naslov',
    price: 'Cena',
    description: 'Opis',
    comparables: 'Slični oglasi ({count})',
    product: 'Isti proizvod',
    productPage: 'Stranica proizvoda',
    status: 'Status',
    ownerEdited: 'Tekst si menjao ti',
    editText: 'Izmeni tekst',
    write: 'Napiši oglas sam',
    form: {
      title: 'Naslov',
      titleHint: 'Brend, vrsta, veličina i najvažnija osobina: kupci pretražuju po tim rečima.',
      characters: plural('{count} znak', '{count} znaka', '{count} znakova'),
      description: 'Opis',
      descriptionHint: 'Prazan red pravi novi pasus.',
      price: 'Cena',
      kpCategory: 'Kategorija na KP-u',
      kpCategoryPlaceholder: 'npr. Odeća | Muška › Jakne i šuškavci',
      save: 'Sačuvaj oglas',
      errors: {
        title: 'Naslov treba da ima od 5 do 100 znakova.',
        description: 'Opis treba da ima od 20 do 5000 znakova.',
        price: 'Upiši cenu u dinarima, npr. 8500.',
        kpCategory: 'Najviše 120 znakova.',
      },
    },
    kp: {
      title: 'Za KP formu',
      hint: 'Ovo biraš pri postavljanju oglasa na KupujemProdajem.',
      category: 'Kategorija',
      condition: 'Stanje',
      size: 'Veličina',
      brand: 'Brend',
      delivery: 'Isporuka',
      pickup: 'Lično preuzimanje',
      shipping: 'Dostava',
    },
  },

  status: {
    posted: 'Objavio sam oglas',
    sold: 'Prodato',
    soldQuestion: 'Za koliko je prodato?',
    notPosted: 'Nije još objavljeno',
    notSold: 'Ipak nije prodato',
    reprocess: 'Obradi ponovo',
    errors: {
      unknown: 'Nepoznat status.',
      notWritten: 'Oglas još nije napisan.',
      price: 'Upiši cenu u dinarima.',
    },
  },

  form: {
    newTitle: 'Nova stvar',
    newIntro:
      'Sva polja su opciona. Što više staviš, to je oglas tačniji, a slike etiketa su najvažnije.',
    editTitle: 'Izmena',
    editIntro: 'Promeni šta treba i sačuvaj.',
    editIntroReady: 'Oglas je već napisan. Ako nešto promeniš, stvar se vraća na obradu.',
    savedNext: 'Sačuvano: {name}. Možeš odmah da dodaš sledeću stvar.',
    savedNextUnnamed: 'Sačuvano. Možeš odmah da dodaš sledeću stvar.',
    view: 'Pogledaj',
    saving: 'Čuvam…',
    uploading: 'Šaljem slike {current}/{total}…',
    submitNew: 'Sačuvaj stvar',
    submitEdit: 'Sačuvaj izmene',
    needPhotoOrName: 'Dodaj bar jednu sliku ili naziv.',
    waitForPhotos: 'Sačekaj da se slike pripreme.',
    removeBroken: 'Ukloni slike koje nisu mogle da se otvore.',
    tooManyPhotos: 'Najviše {max} slika po stvari.',

    photos: {
      title: 'Slike',
      add: 'Dodaj slike',
      full: 'Dodato je {max} slika',
      help: 'Na telefonu kamera ili galerija, na računaru prevuci slike ovde. Redosled nije bitan, naslovnu biramo pri obradi.',
      tips: 'Šta i kako slikati',
      preparing: 'Pripremam sliku',
      alt: 'Slika {number}',
      remove: 'Ukloni sliku {number}',
      cantOpen:
        'Browser ne može da otvori ovu sliku (verovatno HEIC). Pošalji je sa telefona ili sačuvaj kao JPG.',
    },

    about: {
      title: 'Šta je to',
      name: 'Naziv',
      namePlaceholder: 'npr. zimska jakna, crna',
      brand: 'Brend',
      brandPlaceholder: 'ako znaš, npr. Columbia',
      brandHint: 'Ako ostaviš prazno, pročitaću ga sa etikete.',
      category: 'Vrsta',
      size: 'Veličina',
      sizePlaceholder: 'sa etikete, npr. L, 52 ili 34/32',
      sizeShortcuts: 'Brzi izbor veličine',
      condition: 'Stanje',
    },

    measurements: {
      title: 'Mere u cm',
      intro: 'Položi stvar ravno, zakopčaj je i meri bez rastezanja.',
      custom: 'Tvoje mere',
      customName: 'Naziv mere {number}',
      customPlaceholder: 'npr. Dubina kapuljače',
      customCm: 'Mera {number} u cm',
      remove: 'Ukloni meru {number}',
      add: 'Dodaj svoju meru',
    },

    highlights: {
      title: 'Šta da istaknem',
      features: 'Detalji',
      featuresHint: 'Označi šta važi. Ne mora ništa.',
      defects: 'Mane',
      defectsPlaceholder: 'npr. sitna fleka na rukavu',
      defectsHint: 'Ostavi prazno ako nema mana.',
      notes: 'Napomena, u tezama',
      notesPlaceholder: 'npr. kupljena prošle zime u TC Ušće, nošena dvaput, odlično greje',
    },

    price: {
      title: 'Cena',
      intro:
        'Pravu cenu predlažem posle provere sličnih oglasa na KP-u. Tvoja procena mi samo pomaže.',
      estimate: 'Moja procena',
      min: 'Najmanje što prihvatam',
      minHint: 'Ne piše se u oglasu.',
      original: 'Plaćeno novo',
      placeholder: 'ako znaš',
    },

    errors: {
      cm: 'Upiši broj od 1 do 400.',
      price: 'Upiši cenu u dinarima, npr. 8500.',
      customLabel: 'Upiši šta je izmereno.',
      customCm: 'Upiši meru u cm.',
      tooLong: 'Predugačko.',
      invalid: 'Neispravna vrednost.',
    },
  },

  photoErrors: {
    missing: 'Nedostaje slika.',
    tooLarge: 'Slika je prevelika.',
    notImage: 'Datoteka nije JPEG, PNG ni WebP slika.',
    tooMany: 'Najviše 10 slika po stvari.',
    badKey: 'Neispravna adresa slike.',
    failed: 'Slanje slike nije uspelo.',
  },

  settings: {
    title: 'Podešavanja',
    intro: 'Upisuješ jednom, a važi za sve oglase.',
    delivery: 'Preuzimanje i slanje',
    city: 'Grad ili opština',
    cityPlaceholder: 'npr. Beograd, Novi Beograd',
    pickup: 'Lično preuzimanje',
    shipping: 'Šaljem brzom poštom',
    fit: 'Kome odgovara',
    fitHint: 'Opšta procena za tvoje stvari. U svakom oglasu se precizira prema merama te stvari.',
    height: 'Visina',
    heightPlaceholder: 'npr. 175–182 cm',
    weight: 'Kilaža',
    weightPlaceholder: 'npr. 74–90 kg',
    build: 'Građa',
    buildPlaceholder: 'npr. šira ramena',
    footer: 'Na kraju svakog oglasa',
    footerPlaceholder: 'npr. Pogledajte i ostale moje oglase, za više komada dajem popust.',
    save: 'Sačuvaj podešavanja',
    tooLong: 'Neko polje je predugačko.',
  },

  notFound: {
    title: 'Ova stranica ne postoji',
    text: 'Možda je stvar obrisana, ili je adresa pogrešna.',
    back: 'Na moje stvari',
  },
};

/** The shape every language provides. Word forms by count are typed as Plural. */
export type Messages = Widen<typeof sr>;

type Widen<T> = T extends Plural
  ? Plural
  : T extends string
    ? string
    : T extends readonly (infer U)[]
      ? Widen<U>[]
      : { [K in keyof T]: Widen<T[K]> };
