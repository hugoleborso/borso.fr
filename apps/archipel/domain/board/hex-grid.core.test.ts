import { describe, expect, it } from 'vitest';
import {
  areNeighbours,
  compareReadingOrder,
  HEX_SIDES,
  keyOfCoordinate,
  keyOfCoordinates,
  listNeighbours,
  listRingAround,
  projectCentre,
  stepFrom,
} from './hex-grid.core';

// @FollowsBlueprint test-pure-unit
describe('stepFrom', () => {
  it('adds the offset to the origin, column and row apart', () => {
    expect(stepFrom({ column: 2, row: -1 }, { column: -1, row: 3 })).toStrictEqual({
      column: 1,
      row: 2,
    });
  });
});

describe('listNeighbours', () => {
  it('lists the six neighbours clockwise from the east', () => {
    expect(listNeighbours({ column: 1, row: 1 })).toStrictEqual([
      { column: 2, row: 1 },
      { column: 1, row: 2 },
      { column: 0, row: 2 },
      { column: 0, row: 1 },
      { column: 1, row: 0 },
      { column: 2, row: 0 },
    ]);
  });
});

describe('HEX_SIDES', () => {
  it('flanks each side with the two tiles both of its hexagons touch', () => {
    const origin = { column: 0, row: 0 };
    for (const side of HEX_SIDES) {
      for (const flank of side.flanks) {
        expect(areNeighbours(origin, flank)).toBe(true);
        expect(areNeighbours(side.direction, flank)).toBe(true);
      }
      expect(side.flanks[0]).not.toStrictEqual(side.flanks[1]);
    }
  });
});

describe('keyOfCoordinate', () => {
  it('writes the column then the row', () => {
    expect(keyOfCoordinate({ column: 2, row: -1 })).toBe('2,-1');
  });
});

describe('keyOfCoordinates', () => {
  it('gives one key for a set of tiles, whatever order they come in', () => {
    const forward = keyOfCoordinates([
      { column: 1, row: 0 },
      { column: 0, row: 0 },
    ]);
    const backward = keyOfCoordinates([
      { column: 0, row: 0 },
      { column: 1, row: 0 },
    ]);
    expect(forward).toBe('0,0|1,0');
    expect(backward).toBe('0,0|1,0');
  });
});

describe('areNeighbours', () => {
  const origin = { column: 2, row: -1 };

  it('accepts a tile across each of the six sides', () => {
    for (const neighbour of listNeighbours(origin)) {
      expect(areNeighbours(origin, neighbour)).toBe(true);
    }
  });

  it('refuses the tile itself, a tile two steps away and a tile off a corner', () => {
    expect(areNeighbours(origin, origin)).toBe(false);
    expect(areNeighbours(origin, { column: 4, row: -1 })).toBe(false);
    expect(areNeighbours(origin, { column: 3, row: 0 })).toBe(false);
    expect(areNeighbours(origin, { column: 1, row: -2 })).toBe(false);
  });
});

describe('compareReadingOrder', () => {
  it('puts a higher row first, whatever the columns', () => {
    expect(compareReadingOrder({ column: 5, row: 0 }, { column: 0, row: 1 })).toBeLessThan(0);
    expect(compareReadingOrder({ column: 0, row: 1 }, { column: 5, row: 0 })).toBeGreaterThan(0);
  });

  it('orders one row from west to east, and ties only on the same tile', () => {
    expect(compareReadingOrder({ column: -1, row: 2 }, { column: 1, row: 2 })).toBeLessThan(0);
    expect(compareReadingOrder({ column: 1, row: 2 }, { column: -1, row: 2 })).toBeGreaterThan(0);
    expect(compareReadingOrder({ column: 1, row: 2 }, { column: 1, row: 2 })).toBe(0);
  });
});

describe('listRingAround', () => {
  it('lists the six tiles around one tile in reading order', () => {
    expect(listRingAround([{ column: 0, row: 0 }])).toStrictEqual([
      { column: 0, row: -1 },
      { column: 1, row: -1 },
      { column: -1, row: 0 },
      { column: 1, row: 0 },
      { column: -1, row: 1 },
      { column: 0, row: 1 },
    ]);
  });

  it('lists each surrounding tile once and none of the region', () => {
    const ring = listRingAround([
      { column: 0, row: 0 },
      { column: 1, row: 0 },
    ]);
    expect(ring).toHaveLength(8);
    expect(ring).not.toContainEqual({ column: 0, row: 0 });
    expect(ring).not.toContainEqual({ column: 1, row: 0 });
  });
});

describe('projectCentre', () => {
  it('shifts each row half a tile east and spaces rows by the height of a pointy hexagon', () => {
    const centre = projectCentre({ column: 2, row: 2 });
    expect(centre.x).toBe(3);
    expect(centre.y).toBeCloseTo(Math.sqrt(3), 12);
    expect(projectCentre({ column: 0, row: -1 })).toStrictEqual({
      x: -0.5,
      y: -Math.sqrt(3) / 2,
    });
  });
});
