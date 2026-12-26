import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import { describe, expect, it } from 'vitest';
import { bakeSeaMap, OPEN_SEA_DISTANCE, type SeaMap, TEXELS_PER_UNIT } from './sea-map.utils';

const TILE = { x: 2, y: 3 * SEEN_DEPTH };
const NEIGHBOUR = { x: 6, y: 3 * SEEN_DEPTH };

function measureAt(map: SeaMap, { x, y }: Point): number {
  const column = Math.floor((x - map.left) * TEXELS_PER_UNIT);
  const row = Math.floor((y - map.top) * TEXELS_PER_UNIT);
  return map.values[row * map.columns + column] ?? Number.NaN;
}

// @FollowsBlueprint test-pure-unit
describe('bakeSeaMap', () => {
  it('covers the land and four units of water on each side, on the ground and not as it is seen', () => {
    const alone = bakeSeaMap([TILE], 0);
    expect(alone.left).toBeCloseTo(2 - HEX_RADIUS - 4, 6);
    expect(alone.top).toBeCloseTo(3 - HEX_RADIUS - 4, 6);
    expect(alone.columns).toBe(Math.ceil((2 * HEX_RADIUS + 8) * TEXELS_PER_UNIT));
    expect(alone.rows).toBe(alone.columns);
    expect(alone.width).toBeCloseTo(alone.columns / TEXELS_PER_UNIT, 10);
    expect(alone.height).toBeCloseTo(alone.rows / TEXELS_PER_UNIT, 10);
    expect(alone.values).toHaveLength(alone.columns * alone.rows);
  });

  it('widens with the land', () => {
    const alone = bakeSeaMap([TILE], 0);
    const both = bakeSeaMap([NEIGHBOUR, TILE], 0);
    const down = bakeSeaMap([TILE, { x: 2, y: 7 * SEEN_DEPTH }], 0);
    expect(both.left).toBe(alone.left);
    expect(both.columns).toBe(Math.ceil((4 + 2 * HEX_RADIUS + 8) * TEXELS_PER_UNIT));
    expect(both.rows).toBe(alone.rows);
    expect(down.top).toBe(alone.top);
    expect(down.rows).toBe(both.columns);
  });

  it('follows the straight sides of a tile near the shore', () => {
    const alone = bakeSeaMap([TILE], 0);
    expect(measureAt(alone, { x: 2 + 0.5, y: 3 })).toBeCloseTo(0, 1);
    expect(measureAt(alone, { x: 2 + 0.7, y: 3 })).toBeCloseTo(0.2, 1);
    expect(measureAt(alone, { x: 2 - 0.7, y: 3 })).toBeCloseTo(0.2, 1);
    const corner = 0.7 / (Math.sqrt(3) / 2);
    expect(measureAt(alone, { x: 2, y: 3 + corner })).toBeCloseTo(0.2, 1);
    expect(measureAt(alone, { x: 2, y: 3 - corner })).toBeCloseTo(0.2, 1);
    expect(measureAt(alone, { x: 2, y: 3 })).toBeCloseTo(-0.45, 1);
  });

  it('rounds the island far from the shore', () => {
    const alone = bakeSeaMap([TILE], 0);
    const across = measureAt(alone, { x: 2 + 3, y: 3 });
    const down = measureAt(alone, { x: 2, y: 3 - 3 });
    const aslant = measureAt(alone, { x: 2 - 3 / Math.SQRT2, y: 3 + 3 / Math.SQRT2 });
    for (const distance of [across, down, aslant]) expect(distance).toBeCloseTo(2.5, 1);
  });

  it('never falls while it moves from the straight sides to the round ones', () => {
    const alone = bakeSeaMap([TILE], 0);
    const walk = Array.from({ length: 60 }, (_, step) =>
      measureAt(alone, { x: 2.5 + step / TEXELS_PER_UNIT, y: 3 }),
    );
    expect(walk).toEqual(walk.toSorted((left, right) => left - right));
    expect(measureAt(alone, { x: 2.5 + 0.55, y: 3 })).toBeCloseTo(0.57, 1);
  });

  it('leaves the straight sides little by little past the point of a tile', () => {
    const alone = bakeSeaMap([TILE], 0);
    for (const [away, distance] of [
      [1, 0.387],
      [1.2, 0.676],
      [1.4, 0.905],
    ] as const)
      expect(measureAt(alone, { x: 2, y: 3 + away })).toBeCloseTo(distance, 2);
  });

  it('measures to the nearest tile', () => {
    const both = bakeSeaMap([TILE, NEIGHBOUR], 0);
    expect(measureAt(both, { x: 6.7, y: 3 })).toBeCloseTo(0.2, 1);
    expect(measureAt(both, { x: 2.7, y: 3 })).toBeCloseTo(0.2, 1);
    expect(measureAt(both, { x: 4, y: 3 })).toBeLessThan(1.6);
  });

  it('starts further out around a wider beach, near the shore and far from it', () => {
    const alone = bakeSeaMap([TILE], 0);
    const wider = bakeSeaMap([TILE], 0.1);
    for (const away of [0.7, 3])
      expect(measureAt(wider, { x: 2 + away, y: 3 })).toBeCloseTo(
        measureAt(alone, { x: 2 + away, y: 3 }) - 0.1,
        1.5,
      );
    expect(wider.columns).toBe(alone.columns);
  });

  it('is one far point of open sea with no land', () => {
    expect(bakeSeaMap([], 0)).toStrictEqual({
      left: 0,
      top: 0,
      width: 1,
      height: 1,
      columns: 1,
      rows: 1,
      values: Float32Array.of(OPEN_SEA_DISTANCE),
    });
  });
});
