// Geometry of the photo edits made by the processing script (scripts/agent.ts render).
// It lives here, apart from the script, so it can be tested.

export type Size = { width: number; height: number };
export type Crop = { left: number; top: number; right: number; bottom: number };

/** Largest centred rectangle with the same proportions that fits in an image turned by `degrees`. */
export function inscribedScale(width: number, height: number, degrees: number) {
  const radians = (Math.abs(degrees) * Math.PI) / 180;
  const ratio = Math.max(width, height) / Math.min(width, height);
  return 1 / (Math.cos(radians) + ratio * Math.sin(radians));
}

/**
 * The part of a straightened photo to keep. Turning a photo by a few degrees makes the canvas
 * larger and leaves empty corners, so only the centred rectangle without them is kept, and then
 * the crop asked for is cut from it. `canvas` is the size after turning, `upright` before it.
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
