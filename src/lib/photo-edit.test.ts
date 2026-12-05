import { describe, expect, it } from 'vitest';
import { inscribedScale, keptArea } from './photo-edit';

/** Size of the canvas after turning a w×h photo, as sharp makes it. */
function turnedCanvas(width: number, height: number, degrees: number) {
  const radians = (Math.abs(degrees) * Math.PI) / 180;
  return {
    width: Math.ceil(width * Math.cos(radians) + height * Math.sin(radians)),
    height: Math.ceil(width * Math.sin(radians) + height * Math.cos(radians)),
  };
}

describe('inscribedScale', () => {
  it('keeps the whole photo when it is not turned', () => {
    expect(inscribedScale(4000, 3000, 0)).toBe(1);
  });

  it('shrinks more for larger angles and the same either way', () => {
    const small = inscribedScale(3000, 4000, 2);
    const large = inscribedScale(3000, 4000, 8);
    expect(small).toBeLessThan(1);
    expect(large).toBeLessThan(small);
    expect(inscribedScale(3000, 4000, -8)).toBe(large);
  });

  it('gives a rectangle whose corners stay inside the turned photo', () => {
    const [width, height, degrees] = [3000, 4000, 6];
    const scale = inscribedScale(width, height, degrees);
    const radians = (degrees * Math.PI) / 180;
    // A corner of the kept rectangle, turned back into the photo's own frame.
    const [x, y] = [(width * scale) / 2, (height * scale) / 2];
    for (const [cx, cy] of [
      [x, y],
      [x, -y],
    ]) {
      const u = cx * Math.cos(radians) + cy * Math.sin(radians);
      const v = -cx * Math.sin(radians) + cy * Math.cos(radians);
      expect(Math.abs(u)).toBeLessThanOrEqual(width / 2 + 1e-6);
      expect(Math.abs(v)).toBeLessThanOrEqual(height / 2 + 1e-6);
    }
  });
});

describe('keptArea', () => {
  it('keeps the whole photo without straightening or crop', () => {
    expect(keptArea({ width: 3000, height: 4000 }, { width: 3000, height: 4000 }, 0)).toEqual({
      left: 0,
      top: 0,
      width: 3000,
      height: 4000,
    });
  });

  it('cuts the share of each side asked for', () => {
    const area = keptArea({ width: 1000, height: 2000 }, { width: 1000, height: 2000 }, 0, {
      left: 0.1,
      bottom: 0.25,
    });
    expect(area).toEqual({ left: 100, top: 0, width: 900, height: 1500 });
  });

  it('stays inside the canvas and keeps the proportions after straightening', () => {
    const upright = { width: 3000, height: 4000 };
    const canvas = turnedCanvas(upright.width, upright.height, 4);
    const area = keptArea(canvas, upright, 4);
    expect(area.left).toBeGreaterThan(0);
    expect(area.top).toBeGreaterThan(0);
    expect(area.left + area.width).toBeLessThanOrEqual(canvas.width);
    expect(area.top + area.height).toBeLessThanOrEqual(canvas.height);
    expect(area.width / area.height).toBeCloseTo(upright.width / upright.height, 2);
  });
});
