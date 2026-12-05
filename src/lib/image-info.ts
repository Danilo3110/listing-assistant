// Reads the type and size of an uploaded image from its first bytes, without an image library.
// The browser resizes photos to JPEG before uploading, but anything sent to the server is
// checked again here: only real JPEG, PNG and WebP files are stored.

export type ImageInfo = {
  type: 'image/jpeg' | 'image/png' | 'image/webp';
  width: number;
  height: number;
};

function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2; // after the FF D8 start marker
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1];
    // Markers without a length: padding (FF), restart markers and TEM.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      offset += 2;
      continue;
    }
    const length = view.getUint16(offset + 2);
    // Start-of-frame markers (C0–CF, except DHT C4, JPG C8 and DAC CC) hold the size.
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

function pngSize(bytes: Uint8Array) {
  if (bytes.length < 24) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

function webpSize(bytes: Uint8Array) {
  if (bytes.length < 30) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunk = String.fromCharCode(...bytes.slice(12, 16));
  if (chunk === 'VP8X') {
    const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
    const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
    return { width, height };
  }
  if (chunk === 'VP8 ') {
    return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    const bits = view.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.slice(start, end));

export function imageInfo(bytes: Uint8Array): ImageInfo | null {
  let size: { width: number; height: number } | null = null;
  let type: ImageInfo['type'] | null = null;

  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    type = 'image/jpeg';
    size = jpegSize(bytes);
  } else if (ascii(bytes, 1, 4) === 'PNG') {
    type = 'image/png';
    size = pngSize(bytes);
  } else if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') {
    type = 'image/webp';
    size = webpSize(bytes);
  }

  if (!type || !size || size.width < 1 || size.height < 1) return null;
  return { type, ...size };
}

export const EXTENSIONS: Record<ImageInfo['type'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
