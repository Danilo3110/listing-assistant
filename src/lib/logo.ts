// The logo: a white price tag with an orange hole on the brand green. One drawing on a 512 × 512
// square, used by the header (components/LogoMark.tsx) and by scripts/app-icons.ts, which makes
// the favicon and the home-screen icons from it. The colours stay the same in dark mode.

export const LOGO_SIZE = 512;

export const LOGO_COLORS = {
  background: '#1e5a48',
  tag: '#ffffff',
  hole: '#c85a24',
} as const;

/** Moves the tilted tag to the middle of the square and tilts it. */
export const LOGO_TRANSFORM = 'translate(36 -40) rotate(45 256 262)';
/** The tag, point up before the tilt. Drawn with a thick round stroke to soften the corners. */
export const LOGO_TAG = 'M168 210 L256 122 L344 210 V404 Q344 424 324 424 H188 Q168 424 168 404 Z';
export const LOGO_TAG_STROKE = 28;
export const LOGO_HOLE = { cx: 256, cy: 214, r: 30 } as const;
/** Two short lines on the tag, like a price written on it. */
export const LOGO_LINES = 'M206 300 H306 M206 350 H276';
export const LOGO_LINE_WIDTH = 22;

/** iOS-like corner radius, for the places that don't round the icon themselves. */
export const LOGO_RADIUS = 114;

/**
 * The logo as an SVG document. `radius` rounds the square (0 for icons the system rounds itself),
 * `scale` shrinks the tag inside it (maskable icons need the drawing within the middle 80%).
 */
export function logoSvg({ radius = 0, scale = 1 }: { radius?: number; scale?: number } = {}) {
  const half = LOGO_SIZE / 2;
  const fit =
    scale === 1 ? '' : `translate(${half} ${half}) scale(${scale}) translate(-${half} -${half}) `;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO_SIZE} ${LOGO_SIZE}" width="${LOGO_SIZE}" height="${LOGO_SIZE}">
  <rect width="${LOGO_SIZE}" height="${LOGO_SIZE}" rx="${radius}" fill="${LOGO_COLORS.background}"/>
  <g transform="${fit}${LOGO_TRANSFORM}">
    <path d="${LOGO_TAG}" fill="${LOGO_COLORS.tag}" stroke="${LOGO_COLORS.tag}" stroke-width="${LOGO_TAG_STROKE}" stroke-linejoin="round"/>
    <circle cx="${LOGO_HOLE.cx}" cy="${LOGO_HOLE.cy}" r="${LOGO_HOLE.r}" fill="${LOGO_COLORS.hole}"/>
    <path d="${LOGO_LINES}" stroke="${LOGO_COLORS.background}" stroke-width="${LOGO_LINE_WIDTH}" stroke-linecap="round"/>
  </g>
</svg>
`;
}
