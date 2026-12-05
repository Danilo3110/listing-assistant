/**
 * Makes the favicon and the home-screen icons from the logo in src/lib/logo.ts. Run it after
 * changing the logo; the files are committed.
 *
 *   npx tsx scripts/app-icons.ts   (from the project folder)
 *
 *   src/app/icon.svg           favicon for browsers that take SVG
 *   src/app/favicon.ico        16, 32 and 48 px for the others
 *   src/app/apple-icon.png     180 px, square: iOS rounds the corners itself
 *   public/icons/icon-*.png    192 and 512 px for the web app manifest, and a maskable 512 px
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { LOGO_RADIUS, logoSvg } from '../src/lib/logo';

const app = path.resolve('src', 'app');
const icons = path.resolve('public', 'icons');

function png(svg: string, size: number) {
  return sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
}

/** An .ico file holding PNG images, which every current browser reads. */
function ico(images: { size: number; data: Buffer }[]) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt8(0, entry + 2); // no palette
    header.writeUInt8(0, entry + 3);
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

async function main() {
  const rounded = logoSvg({ radius: LOGO_RADIUS });
  const square = logoSvg();

  await mkdir(icons, { recursive: true });
  await writeFile(path.join(app, 'icon.svg'), rounded);
  const sizes = [16, 32, 48];
  const favicons = await Promise.all(
    sizes.map(async (size) => ({ size, data: await png(rounded, size) })),
  );
  await writeFile(path.join(app, 'favicon.ico'), ico(favicons));
  await writeFile(path.join(app, 'apple-icon.png'), await png(square, 180));
  await writeFile(path.join(icons, 'icon-192.png'), await png(square, 192));
  await writeFile(path.join(icons, 'icon-512.png'), await png(square, 512));
  // Android crops maskable icons to a circle or another shape: the tag stays in the middle 80%.
  await writeFile(
    path.join(icons, 'icon-maskable-512.png'),
    await png(logoSvg({ scale: 0.8 }), 512),
  );
  console.log('Icons written to src/app and public/icons.');
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
