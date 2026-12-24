import { describe, expect, it } from 'vitest';
import {
  isWithin,
  measureClash,
  measureSpill,
  moveShape,
  traceBox,
  traceDisc,
  traceGroundDisc,
  traceRoundedBox,
  traceShape,
  traceTrimmedBox,
} from './board-shape.utils';
import { SEEN_DEPTH } from './board-tilt.utils';

const PRECISION = 9;
const boxAt = (across: number, down: number) =>
  traceBox({ centre: { x: across, y: down }, width: 2, height: 1 });

// @FollowsBlueprint test-pure-unit
describe('tracing shapes', () => {
  it('reads the extent of a set of points and the outward normal of each side', () => {
    const triangle = traceShape([
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 0, y: 3 },
    ]);
    expect([triangle.left, triangle.right, triangle.top, triangle.bottom]).toEqual([0, 4, 0, 3]);
    expect(triangle.normals).toHaveLength(3);
    const [up, slanted, left] = triangle.normals;
    expect(up).toEqual({ x: 0, y: -1 });
    expect(slanted?.x).toBeCloseTo(0.6, PRECISION);
    expect(slanted?.y).toBeCloseTo(0.8, PRECISION);
    expect(left).toEqual({ x: -1, y: 0 });
  });

  it('cuts each corner of a box by its own trim', () => {
    const { points } = traceTrimmedBox(
      { centre: { x: 5, y: 10 }, width: 10, height: 20 },
      { topLeft: 1, topRight: 2, bottomLeft: 3, bottomRight: 4 },
    );
    expect(points).toEqual([
      { x: 1, y: 0 },
      { x: 8, y: 0 },
      { x: 10, y: 2 },
      { x: 10, y: 16 },
      { x: 6, y: 20 },
      { x: 3, y: 20 },
      { x: 0, y: 17 },
      { x: 0, y: 1 },
    ]);
  });

  it('gives a plain box four sides, though it is drawn from eight points', () => {
    expect(boxAt(0, 0).normals).toHaveLength(4);
  });

  it('touches a disc of the same radius at its sides and at its diagonals', () => {
    const disc = traceDisc({ x: 1, y: 1 }, 1);
    expect([disc.left, disc.right, disc.top, disc.bottom]).toEqual([0, 2, 0, 2]);
    for (const { x, y } of disc.normals) {
      const reach = Math.max(...disc.points.map((point) => (point.x - 1) * x + (point.y - 1) * y));
      expect(reach).toBeCloseTo(1, PRECISION);
    }
    const [start] = traceRoundedBox({ centre: { x: 1, y: 1 }, width: 2, height: 2 }, 1).points;
    expect(start).toEqual(disc.points[0]);
  });
});

describe('traceGroundDisc', () => {
  it('lies on the tilted ground, as wide as a disc and as shallow as the ground', () => {
    const disc = traceGroundDisc({ x: 2, y: 3 }, 1);
    expect(disc.left).toBeCloseTo(1, PRECISION);
    expect(disc.right).toBeCloseTo(3, PRECISION);
    expect(disc.top).toBeCloseTo(3 - SEEN_DEPTH, PRECISION);
    expect(disc.bottom).toBeCloseTo(3 + SEEN_DEPTH, PRECISION);
  });

  it('turns the normal of each side away from its centre', () => {
    const centre = { x: 2, y: 3 };
    const { points, normals } = traceGroundDisc(centre, 1);
    expect(normals).toHaveLength(points.length);
    for (const [index, { x, y }] of normals.entries()) {
      const start = points[index] ?? centre;
      expect((start.x - centre.x) * x + (start.y - centre.y) * y).toBeGreaterThan(0);
    }
  });
});

describe('moveShape', () => {
  it('is the shape traced where it moved to', () => {
    const trims = { topLeft: 0.1, topRight: 0.2, bottomLeft: 0.3, bottomRight: 0.4 };
    const traceAt = (across: number, down: number) =>
      traceTrimmedBox({ centre: { x: across, y: down }, width: 2, height: 1 }, trims);
    const start = traceAt(1, 2);
    const moved = moveShape(start, { x: 3, y: -5 });
    const traced = traceAt(4, -3);
    for (const side of ['left', 'right', 'top', 'bottom'] as const)
      expect(moved[side]).toBeCloseTo(traced[side], PRECISION);
    for (const [index, point] of traced.points.entries()) {
      expect(moved.points[index]?.x).toBeCloseTo(point.x, PRECISION);
      expect(moved.points[index]?.y).toBeCloseTo(point.y, PRECISION);
    }
    expect(moved.normals).toBe(start.normals);
    expect(moved.sides).toHaveLength(traced.sides.length);
    for (const [index, side] of traced.sides.entries()) {
      expect(moved.sides[index]?.normal).toEqual(start.sides[index]?.normal);
      expect(moved.sides[index]?.reach).toBeCloseTo(side.reach, PRECISION);
    }
  });
});

describe('isWithin', () => {
  it('sees a disc reach a box from every side, and not one that only touches it', () => {
    const box = boxAt(0, 0);
    expect(isWithin({ x: 0, y: 0 }, 0.5, box)).toBe(true);
    for (const point of [
      { x: 1.4, y: 0 },
      { x: -1.4, y: 0 },
      { x: 0, y: 0.9 },
      { x: 0, y: -0.9 },
    ])
      expect(isWithin(point, 0.5, box)).toBe(true);
    for (const point of [
      { x: 1.5, y: 0 },
      { x: -1.5, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ])
      expect(isWithin(point, 0.5, box)).toBe(false);
  });
});

describe('measureClash', () => {
  it('measures the shortest way out of an overlap, whichever shape comes first', () => {
    for (const [other, depth] of [
      [boxAt(1.7, 0), 0.3],
      [boxAt(-1.7, 0), 0.3],
      [boxAt(0, 0.8), 0.2],
      [boxAt(0, -0.8), 0.2],
    ] as const) {
      expect(measureClash(boxAt(0, 0), other)).toBeCloseTo(depth, PRECISION);
      expect(measureClash(other, boxAt(0, 0))).toBeCloseTo(depth, PRECISION);
    }
  });

  it('is zero for shapes that only touch', () => {
    for (const other of [boxAt(2, 0), boxAt(-2, 0), boxAt(0, 1), boxAt(0, -1)])
      expect(measureClash(boxAt(0, 0), other)).toBe(0);
  });

  it('measures the way out through a slanted side', () => {
    const triangle = traceShape([
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 0, y: 3 },
    ]);
    const onTheSlope = traceBox({ centre: { x: 2, y: 1.5 }, width: 0.2, height: 0.2 });
    expect(measureClash(triangle, onTheSlope)).toBeCloseTo(0.14, PRECISION);
  });

  it('sees through the cut corner of a shape whose extent overlaps', () => {
    const disc = traceDisc({ x: 0, y: 0 }, 1);
    const inTheCorner = traceBox({ centre: { x: 0.95, y: 0.95 }, width: 0.3, height: 0.3 });
    expect(measureClash(disc, inTheCorner)).toBe(0);
    expect(measureClash(inTheCorner, disc)).toBe(0);
  });
});

describe('measureSpill', () => {
  it('is zero inside a hull and the furthest reach outside it', () => {
    const hull = traceBox({ centre: { x: 0, y: 0 }, width: 6, height: 4 });
    expect(measureSpill(boxAt(2, 0), hull)).toBe(0);
    expect(measureSpill(boxAt(2.5, 0), hull)).toBeCloseTo(0.5, PRECISION);
    expect(measureSpill(boxAt(-2.5, 1.7), hull)).toBeCloseTo(0.5, PRECISION);
    expect(measureSpill(boxAt(0, -1.7), hull)).toBeCloseTo(0.2, PRECISION);
  });
});
