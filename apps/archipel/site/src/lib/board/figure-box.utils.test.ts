import { describe, expect, it } from 'vitest';
import { boxBuilding, boxRoad, boxShip } from './figure-box.utils';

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
});
