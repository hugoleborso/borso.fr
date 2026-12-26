import { describe, expect, it } from 'vitest';
import { formatPoints } from './board-drawing.utils';
import {
  HEX_RADIUS,
  listGroundHexCorners,
  measureDistance,
  type Point,
} from './board-geometry.core';
import { MARK } from './board-proportions.utils';
import { projectGround } from './board-tilt.utils';
import { bendShore, formatShore, traceShore } from './board-shore.utils';

const PRECISION = 9;
const CENTRE: Point = { x: 0, y: 0 };
const NEIGHBOUR: Point = { x: 1, y: 0 };
const MOST_BEND = HEX_RADIUS * MARK.shore.bend * Math.SQRT2;
const SPOTS: readonly Point[] = [
  { x: 0.5, y: 0.2 },
  { x: -1.3, y: 2.4 },
  { x: 3, y: -0.7 },
];

// @FollowsBlueprint test-pure-unit
describe('bendShore', () => {
  it('moves a point by its place alone, so two hexes that share it draw it at one spot', () => {
    expect(SPOTS.map(bendShore)).toEqual(SPOTS.map(bendShore));
    const [first, second, third] = SPOTS.map(bendShore);
    expect([first, second, third]).toEqual([
      { x: expect.closeTo(0.472256114, PRECISION), y: expect.closeTo(0.217688562, PRECISION) },
      { x: expect.closeTo(-1.323085681, PRECISION), y: expect.closeTo(2.411640086, PRECISION) },
      { x: expect.closeTo(2.989899204, PRECISION), y: expect.closeTo(-0.683451752, PRECISION) },
    ]);
  });

  it('never moves a point further than the bend, nor every point the same way', () => {
    const moves = traceShore(CENTRE).map((point, index) => {
      const straight = SIDES[index] ?? point;
      return { x: point.x - straight.x, y: point.y - straight.y };
    });
    expect(Math.max(...moves.map((move) => Math.hypot(move.x, move.y)))).toBeLessThan(MOST_BEND);
    expect(moves.some(({ x }) => x > 0) && moves.some(({ x }) => x < 0)).toBe(true);
    expect(moves.some(({ y }) => y > 0) && moves.some(({ y }) => y < 0)).toBe(true);
  });
});

const CORNERS = listGroundHexCorners(CENTRE, HEX_RADIUS * MARK.shore.radius);
const SIDES = CORNERS.flatMap((start, side) => {
  const end = CORNERS[(side + 1) % CORNERS.length] ?? start;
  return Array.from({ length: MARK.shore.pointsPerSide }, (_, step) => ({
    x: start.x + ((end.x - start.x) * step) / MARK.shore.pointsPerSide,
    y: start.y + ((end.y - start.y) * step) / MARK.shore.pointsPerSide,
  }));
});

describe('traceShore', () => {
  it('goes round the hex from corner to corner, each side cut in equal steps', () => {
    const shore = traceShore(CENTRE);
    expect(shore).toHaveLength(SIDES.length);
    for (const [index, point] of SIDES.map(bendShore).entries()) {
      expect(shore[index]?.x).toBeCloseTo(point.x, PRECISION);
      expect(shore[index]?.y).toBeCloseTo(point.y, PRECISION);
    }
  });

  it('keeps foam in sight all round the beach, however the shore bends', () => {
    const beachCorner = HEX_RADIUS * MARK.tile.beach.radius;
    const flat = Math.cos(Math.PI / 6);
    const foam = (HEX_RADIUS * MARK.shore.band.foam) / 2;
    const nearest = Math.min(...traceShore(CENTRE).map((point) => measureDistance(point, CENTRE)));
    expect(nearest + foam).toBeGreaterThan(beachCorner * flat);
  });
});

describe('formatShore', () => {
  it('draws one closed outline per hex, in one path', () => {
    expect(formatShore([CENTRE, NEIGHBOUR])).toBe(
      `M${formatPoints(traceShore(CENTRE))}ZM${formatPoints(traceShore(NEIGHBOUR))}Z`,
    );
    expect(formatShore([])).toBe('');
  });

  it('draws on the ground, under centres given as they are seen', () => {
    const behind = { x: 0.5, y: 2 };
    expect(formatShore([projectGround(behind)])).toBe(`M${formatPoints(traceShore(behind))}Z`);
  });
});
