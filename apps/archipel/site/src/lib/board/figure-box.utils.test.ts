import { describe, expect, it } from 'vitest';
import { boxBuilding, boxRoad, boxShip, measureGap, measureOverlap } from './figure-box.utils';

const FALLING = { start: { x: 1, y: 1 }, end: { x: 1.5, y: 1.25 } };
const RISING = { start: { x: 1.5, y: 1 }, end: { x: 1, y: 1.25 } };

// @FollowsBlueprint test-pure-unit
describe('figure boxes', () => {
  it('boxes a ship around its hull and sail, a little above the middle of its edge', () => {
    expect(boxShip({ start: { x: 0, y: 2 }, end: { x: 2, y: 2 } })).toEqual({
      centre: { x: 1, y: 1.91 },
      width: 0.44,
      height: 0.35,
    });
  });

  it('boxes a building a little above the foot it stands on', () => {
    expect(boxBuilding({ x: 1, y: 2 })).toEqual({
      centre: { x: 1, y: 1.95 },
      width: 0.34,
      height: 0.34,
    });
  });

  it('boxes a road from corner to corner whichever way it slants', () => {
    for (const edge of [FALLING, RISING]) {
      const box = boxRoad(edge);
      expect(box.centre).toEqual({ x: 1.25, y: 1.125 });
      expect(box.width).toBeCloseTo(0.56, 9);
      expect(box.height).toBeCloseTo(0.31, 9);
    }
  });

  it('measures the area two boxes share, none when they are apart on either axis', () => {
    const box = { centre: { x: 0, y: 0 }, width: 2, height: 1 };
    const moveTo = (across: number, down: number) => ({
      ...box,
      centre: { x: across, y: down },
    });
    expect(measureOverlap(box, box)).toBe(2);
    expect(measureOverlap(box, moveTo(1, 0.5))).toBe(0.5);
    expect(measureOverlap(box, moveTo(-1.5, 0))).toBe(0.5);
    expect(measureOverlap(box, moveTo(3, 0))).toBe(0);
    expect(measureOverlap(box, moveTo(0, 2))).toBe(0);
    expect(measureOverlap(box, moveTo(3, 3))).toBe(0);
    expect(measureOverlap(box, { ...box, width: 0.5, height: 0.5 })).toBe(0.25);
  });

  it('measures how far a point lies from the edge of a box, and nothing inside it', () => {
    const box = { centre: { x: 3, y: 5 }, width: 2, height: 4 };
    expect(measureGap(box, { x: 3.5, y: 4 })).toBe(0);
    expect(measureGap(box, { x: 6, y: 5 })).toBe(2);
    expect(measureGap(box, { x: 0, y: 5 })).toBe(2);
    expect(measureGap(box, { x: 3, y: 10 })).toBe(3);
    expect(measureGap(box, { x: 3, y: 1 })).toBe(2);
    expect(measureGap(box, { x: 7, y: 11 })).toBe(5);
  });
});
