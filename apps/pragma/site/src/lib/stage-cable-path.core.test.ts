import { describe, expect, it } from 'vitest';
import { listCableSegments, measureCableMetres } from './stage-cable-path.core';

const START = { x: 0, y: 0, z: 0 };
const CORNER = { x: 2, y: 0, z: 0 };
const END = { x: 2, y: 0, z: 3 };

describe('listCableSegments', () => {
  it('draws nothing without two points', () => {
    expect(listCableSegments([])).toEqual([]);
    expect(listCableSegments([START])).toEqual([]);
  });

  it('draws one straight line between two points', () => {
    expect(listCableSegments([START, CORNER])).toEqual([{ from: START, corner: null, to: CORNER }]);
  });

  it('rounds a corner', () => {
    const before = { x: 1.88, y: 0, z: 0 };
    const after = { x: 2, y: 0, z: 0.12 };
    expect(listCableSegments([START, CORNER, END])).toEqual([
      { from: START, corner: null, to: before },
      { from: before, corner: CORNER, to: after },
      { from: after, corner: null, to: END },
    ]);
  });

  it.each([
    ['before', [{ x: 1.9, y: 0, z: 0 }, CORNER, END]],
    ['after', [START, CORNER, { x: 2, y: 0, z: 0.1 }]],
  ])('tightens the bend when the side %s the corner is short', (_side, points) => {
    const bend = listCableSegments(points)[1];
    expect(bend?.from.x).toBeCloseTo(1.955);
    expect(bend?.to.z).toBeCloseTo(0.045);
  });
});

describe('measureCableMetres', () => {
  it('rounds the run up to the next metre', () => {
    expect(measureCableMetres([START, CORNER, END])).toBe(5);
    expect(measureCableMetres([START, CORNER, { x: 2, y: 0, z: 3.1 }])).toBe(6);
    expect(measureCableMetres([])).toBe(0);
  });
});
