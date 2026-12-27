import { describe, expect, it } from 'vitest';
import {
  blurAlong,
  blurGrid,
  clampInside,
  type Grid,
  type GridEdge,
  weighNeighbours,
  wrapInside,
} from './sea-blur.utils';

const COLUMNS = 7;
const ROWS = 5;
const SIGMA = 0.8;

function lightOne(column: number, row: number): Grid {
  const values = new Float32Array(COLUMNS * ROWS);
  values[row * COLUMNS + column] = 1;
  return { columns: COLUMNS, rows: ROWS, values };
}

function readAt({ values }: Grid, column: number, row: number): number {
  return values[row * COLUMNS + column] ?? Number.NaN;
}

function sumOf({ values }: Grid): number {
  return values.reduce((sum, value) => sum + value, 0);
}

// @FollowsBlueprint test-pure-unit
describe('blurGrid', () => {
  it('spreads one point as a bell of the asked width, the same across and down', () => {
    const blurred = blurGrid(lightOne(3, 2), SIGMA, wrapInside);
    const peak = readAt(blurred, 3, 2);
    const oneAway = Math.exp(-1 / (2 * SIGMA * SIGMA));
    expect(blurred).toMatchObject({ columns: COLUMNS, rows: ROWS });
    expect(readAt(blurred, 4, 2) / peak).toBeCloseTo(oneAway, 5);
    expect(readAt(blurred, 2, 2) / peak).toBeCloseTo(oneAway, 5);
    expect(readAt(blurred, 1, 2) / peak).toBeCloseTo(oneAway ** 4, 5);
  });

  it('reaches three times that width, and no further', () => {
    const wide = { columns: 21, rows: 1, values: new Float32Array(21) };
    wide.values[10] = 1;
    const { values } = blurGrid(wide, 2, wrapInside);
    expect(values[4]).toBeGreaterThan(0);
    expect(values[3]).toBe(0);
  });

  it.each<[string, GridEdge]>([
    ['wraps', wrapInside],
    ['clamps', clampInside],
  ])('keeps a flat grid flat when it %s', (_way, edge) => {
    const flat = { columns: 4, rows: 3, values: new Float32Array(12).fill(0.5) };
    for (const value of blurGrid(flat, 1.5, edge).values) expect(value).toBeCloseTo(0.5, 5);
  });

  it('meets itself at the edges when it wraps, so a pattern repeats with no seam', () => {
    const blurred = blurGrid(lightOne(0, 0), SIGMA, wrapInside);
    expect(readAt(blurred, COLUMNS - 1, 0)).toBeCloseTo(readAt(blurred, 1, 0), 6);
    expect(readAt(blurred, 0, ROWS - 1)).toBeCloseTo(readAt(blurred, 0, 1), 6);
    expect(sumOf(blurred)).toBeCloseTo(1, 5);
  });

  it('repeats its last point past the edges when it clamps', () => {
    const start = blurGrid(lightOne(0, 2), SIGMA, clampInside);
    const end = blurGrid(lightOne(COLUMNS - 1, 2), SIGMA, clampInside);
    expect(readAt(start, COLUMNS - 1, 2)).toBe(0);
    expect(sumOf(start)).toBeGreaterThan(1);
    expect(sumOf(end)).toBeCloseTo(sumOf(start), 5);
  });
});

describe('weighNeighbours', () => {
  it('shares one whole between the neighbours, the nearest first', () => {
    const [far = 0, near = 0, middle = 0, ...others] = weighNeighbours(SIGMA / 1.2);
    expect(others).toHaveLength(2);
    expect(far).toBeGreaterThan(0);
    expect(near).toBeGreaterThan(far);
    expect(middle).toBeGreaterThan(near);
    expect(weighNeighbours(SIGMA).reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1, 5);
  });
});

describe('blurAlong', () => {
  it('spreads each line on its own, whichever way the lines lie', () => {
    const weights = Float32Array.of(0.25, 0.5, 0.25);
    const values = Float32Array.of(0, 4, 0, 8, 0, 0);
    const across = { size: 3, step: 1 };
    const down = { size: 2, step: 3 };
    expect([...blurAlong(values, across, down, weights, clampInside)]).toEqual([1, 2, 1, 6, 2, 0]);
    expect([...blurAlong(values, down, across, weights, clampInside)]).toEqual([2, 3, 0, 6, 1, 0]);
  });
});
