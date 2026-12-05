// Draws the demo account's sample photos: a flat illustration of each thing and a close-up of
// its label, as JPEGs in public/demo/ (full size and thumbnail). Run with `node scripts/demo-images.mjs`
// after changing the drawings; the files are committed.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = new URL('../public/demo/', import.meta.url);
const file = (name) => fileURLToPath(new URL(name, OUT));
const W = 900;
const H = 1200;

function darker(hex, amount = 0.28) {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift) => Math.round(((value >> shift) & 255) * (1 - amount));
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

const TOP = (c, d) => `
  <path d="M330 300 L390 268 Q450 300 510 268 L570 300 L700 380 L742 760 L660 772 L638 470 L630 900 L270 900 L262 470 L240 772 L158 760 L200 380 Z" fill="${c}"/>
  <path d="M390 268 Q450 332 510 268 L500 246 Q450 282 400 246 Z" fill="${d}"/>`;

const DRAWINGS = {
  jacket: (c, d) => `${TOP(c, d)}
    <line x1="450" y1="300" x2="450" y2="900" stroke="${d}" stroke-width="7"/>
    <rect x="300" y="640" width="110" height="14" rx="7" fill="${d}"/>
    <rect x="490" y="640" width="110" height="14" rx="7" fill="${d}"/>
    <path d="M262 470 L262 560 M638 470 L638 560" stroke="${d}" stroke-width="5"/>`,
  hoodie: (c, d) => `${TOP(c, d)}
    <path d="M372 302 Q360 168 450 158 Q540 168 528 302 Q450 340 372 302 Z" fill="${d}"/>
    <path d="M340 700 L560 700 L592 830 L308 830 Z" fill="${d}" opacity="0.55"/>
    <path d="M430 330 L424 420 M470 330 L476 420" stroke="#f4f1ea" stroke-width="6" stroke-linecap="round"/>`,
  sneakers: (c, d) => `
    <path d="M168 720 Q178 600 262 560 L420 518 Q472 500 522 560 Q602 640 702 660 Q762 672 762 722 L762 760 L168 760 Z" fill="${c}"/>
    <rect x="156" y="748" width="618" height="54" rx="24" fill="#f7f4ee" stroke="${d}" stroke-width="6"/>
    <path d="M300 692 Q452 642 642 694" stroke="${d}" stroke-width="18" fill="none" stroke-linecap="round"/>
    <path d="M430 548 L470 586 M454 532 L494 570 M478 520 L518 556" stroke="#f7f4ee" stroke-width="9" stroke-linecap="round"/>`,
  boots: (c, d) => `
    <path d="M330 258 L522 258 L532 640 Q642 682 702 722 Q732 742 732 782 L732 822 L320 822 Z" fill="${c}"/>
    <rect x="308" y="812" width="436" height="58" rx="18" fill="${d}"/>
    <path d="M370 330 L480 330 M370 400 L480 400 M370 470 L480 470 M370 540 L480 540" stroke="${d}" stroke-width="10" stroke-linecap="round"/>
    <rect x="322" y="258" width="210" height="40" rx="10" fill="${d}"/>`,
  backpack: (c, d) => `
    <path d="M400 300 Q450 220 500 300" stroke="${d}" stroke-width="24" fill="none" stroke-linecap="round"/>
    <rect x="268" y="296" width="364" height="590" rx="96" fill="${c}"/>
    <rect x="318" y="610" width="264" height="214" rx="52" fill="${d}"/>
    <path d="M318 430 Q450 380 582 430" stroke="${d}" stroke-width="8" fill="none"/>
    <rect x="438" y="640" width="24" height="60" rx="10" fill="#f4f1ea"/>`,
  jeans: (c, d) => `
    <path d="M298 258 L602 258 L642 922 L500 922 L450 470 L400 922 L258 922 Z" fill="${c}"/>
    <rect x="294" y="250" width="312" height="54" rx="10" fill="${d}"/>
    <path d="M318 304 Q350 380 410 352 M582 304 Q550 380 490 352" stroke="${d}" stroke-width="7" fill="none"/>
    <path d="M450 304 L450 470" stroke="${d}" stroke-width="6"/>
    <circle cx="450" cy="278" r="10" fill="#d9b25a"/>`,
  skipants: (c, d) => `
    <path d="M298 258 L602 258 L652 922 L500 922 L450 480 L400 922 L248 922 Z" fill="${c}"/>
    <rect x="294" y="250" width="312" height="54" rx="14" fill="${d}"/>
    <rect x="270" y="560" width="110" height="160" rx="40" fill="${d}" opacity="0.6"/>
    <rect x="520" y="560" width="110" height="160" rx="40" fill="${d}" opacity="0.6"/>
    <path d="M262 880 L398 880 M502 880 L640 880" stroke="#f4f1ea" stroke-width="10"/>`,
  cap: (c, d) => `
    <path d="M250 642 Q262 400 450 390 Q640 400 652 642 Z" fill="${c}"/>
    <path d="M560 640 Q768 638 808 692 Q700 726 540 692 Z" fill="${d}"/>
    <path d="M450 392 L450 640 M350 420 Q330 520 330 640 M550 420 Q570 520 570 640" stroke="${d}" stroke-width="6" fill="none"/>
    <circle cx="450" cy="392" r="16" fill="${d}"/>`,
};

const ITEMS = [
  { key: 'jacket', color: '#2f4a6d', bg: '#dfe6ee', label: ['L', '100% poliester', 'Vodootporna'] },
  {
    key: 'sneakers',
    color: '#c9563c',
    bg: '#f3e2da',
    label: ['43', 'Koža / tekstil', 'Gumeni đon'],
  },
  {
    key: 'backpack',
    color: '#3c6e5a',
    bg: '#dcebe3',
    label: ['13 l', '100% najlon', 'Džep za laptop'],
  },
  { key: 'hoodie', color: '#7a7f87', bg: '#e6e7ea', label: ['M', '80% pamuk', '20% poliester'] },
  { key: 'jeans', color: '#3b5b8c', bg: '#e1e7f0', label: ['32/32', '99% pamuk', '1% elastin'] },
  { key: 'cap', color: '#2c3a33', bg: '#e8e4d8', label: ['Univerzalna', '100% pamuk', 'Podesiva'] },
  { key: 'skipants', color: '#a33a3a', bg: '#f1dede', label: ['L', 'Membrana 10k', 'Ventilacija'] },
  { key: 'boots', color: '#6b4a2e', bg: '#efe5da', label: ['42', 'Nubuk', 'Vodootporne'] },
];

function frame(bg, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/>
        <stop offset="1" stop-color="#000000" stop-opacity="0.06"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="${bg}"/>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <ellipse cx="450" cy="1010" rx="330" ry="34" fill="#000" opacity="0.07"/>
    ${body}
    <text x="40" y="1160" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#000" opacity="0.35">Oglas Studio · primer</text>
  </svg>`;
}

function labelPhoto(item) {
  const [size, line1, line2] = item.label;
  return frame(
    item.bg,
    `<g transform="rotate(-4 450 600)">
      <rect x="230" y="270" width="440" height="640" rx="28" fill="#fbfaf7" stroke="${darker(item.bg, 0.2)}" stroke-width="4"/>
      <circle cx="450" cy="330" r="16" fill="${item.bg}"/>
      <text x="450" y="470" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="44" fill="#333">ETIKETA</text>
      <text x="450" y="600" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${size.length > 6 ? 64 : 110}" fill="#222">${size}</text>
      <text x="450" y="700" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="38" fill="#444">${line1}</text>
      <text x="450" y="760" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="38" fill="#444">${line2}</text>
      <path d="M300 830 L600 830" stroke="#ccc" stroke-width="4"/>
    </g>`,
  );
}

await mkdir(OUT, { recursive: true });
for (const item of ITEMS) {
  const photos = [
    frame(item.bg, DRAWINGS[item.key](item.color, darker(item.color))),
    labelPhoto(item),
  ];
  for (const [index, svg] of photos.entries()) {
    const name = `${item.key}-${index + 1}`;
    const image = sharp(Buffer.from(svg));
    await image
      .clone()
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(file(`${name}-full.jpg`));
    await image
      .clone()
      .resize(360, 480)
      .jpeg({ quality: 78, mozjpeg: true })
      .toFile(file(`${name}-thumb.jpg`));
  }
}
console.log(`Wrote ${ITEMS.length * 4} files to public/demo/`);
