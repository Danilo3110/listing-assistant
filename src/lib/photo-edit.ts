// Rotate/crop geometry for `scripts/agent.ts render`, kept here so it can be unit tested.

export type Size = { width: number; height: number };
export type Crop = { left: number; top: number; right: number; bottom: number };

/** Scale of the largest same-ratio centred rectangle inside an image rotated by `degrees`. */
export function inscribedScale(width: number, height: number, degrees: number) {
  const radians = (Math.abs(degrees) * Math.PI) / 180;
  const ratio = Math.max(width, height) / Math.min(width, height);
  return 1 / (Math.cos(radians) + ratio * Math.sin(radians));
}

/**
 * The area to keep after rotating: the largest centred rectangle without empty corners, then the
 * requested crop (a fraction per side). `canvas` is the size after rotating, `upright` before.
 */
export function keptArea(canvas: Size, upright: Size, degrees: number, crop: Partial<Crop> = {}) {
  const scale = degrees ? inscribedScale(upright.width, upright.height, degrees) : 1;
  // A pixel off each side hides the anti-aliased edge of the turned photo.
  const margin = degrees ? 2 : 0;
  const innerWidth = Math.min(canvas.width, Math.floor(upright.width * scale) - margin);
  const innerHeight = Math.min(canvas.height, Math.floor(upright.height * scale) - margin);
  const { left, top, right, bottom } = { left: 0, top: 0, right: 0, bottom: 0, ...crop };
  return {
    left: Math.floor((canvas.width - innerWidth) / 2 + innerWidth * left),
    top: Math.floor((canvas.height - innerHeight) / 2 + innerHeight * top),
    width: Math.floor(innerWidth * (1 - left - right)),
    height: Math.floor(innerHeight * (1 - top - bottom)),
  };
}
