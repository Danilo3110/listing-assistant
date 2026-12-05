import { describe, expect, it } from 'vitest';
import { imageInfo } from './image-info';

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(
    parts.flatMap((part) =>
      typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : part,
    ),
  );

const u16be = (value: number) => [value >> 8, value & 0xff];
const u32be = (value: number) => [
  value >>> 24,
  (value >> 16) & 0xff,
  (value >> 8) & 0xff,
  value & 0xff,
];
const u24le = (value: number) => [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff];

describe('imageInfo', () => {
  it('finds the size of a JPEG after the EXIF block', () => {
    const exif = new Array(40).fill(0);
    const jpeg = bytes(
      [0xff, 0xd8],
      [0xff, 0xe1, ...u16be(exif.length + 2), ...exif], // APP1 (EXIF), skipped
      [0xff, 0xc2, ...u16be(17), 8, ...u16be(3024), ...u16be(4032), 3], // progressive frame
      new Array(12).fill(0),
    );
    expect(imageInfo(jpeg)).toEqual({ type: 'image/jpeg', width: 4032, height: 3024 });
  });

  it('reads the size of a PNG from its header', () => {
    const png = bytes(
      [0x89],
      'PNG\r\n\x1a\n',
      u32be(13),
      'IHDR',
      u32be(1200),
      u32be(1600),
      [8, 6, 0, 0, 0],
    );
    expect(imageInfo(png)).toEqual({ type: 'image/png', width: 1200, height: 1600 });
  });

  it('reads the size of an extended WebP', () => {
    const webp = bytes(
      'RIFF',
      [0, 0, 0, 0],
      'WEBP',
      'VP8X',
      [10, 0, 0, 0],
      [0, 0, 0, 0],
      u24le(2399),
      u24le(1799),
    );
    expect(imageInfo(webp)).toEqual({ type: 'image/webp', width: 2400, height: 1800 });
  });

  it('refuses files that are not images, even with an image name', () => {
    expect(imageInfo(bytes('%PDF-1.7', new Array(40).fill(0)))).toBeNull();
    expect(imageInfo(bytes('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    // A JPEG start marker followed by garbage has no size, so it isn't stored.
    expect(imageInfo(bytes([0xff, 0xd8, 0x00, 0x01], new Array(20).fill(7)))).toBeNull();
  });
});
