import { describe, expect, it } from 'vitest';
import { type Shape, traceBox } from './board-shape.utils';
import {
  readLeastSpill,
  measureCoinStrain,
  measureHullRoom,
  measureStrain,
  type Surroundings,
} from './port-strain.core';

const PRECISION = 9;
const boxAt = (across: number, down: number, width = 2, height = 2): Shape =>
  traceBox({ centre: { x: across, y: down }, width, height });
const OPEN: Surroundings = {
  frame: boxAt(0, 0, 40, 40),
  shores: [],
  forbidden: [],
  taken: [],
  avoided: [],
  pieces: [],
};
const TAG = boxAt(0, 0);
const COIN = boxAt(10, 0);
const OUTLINE = { tag: TAG, coin: COIN, wakes: [] };
const UNDER_THE_TAG = boxAt(1.5, 0);
const UNDER_THE_COIN = boxAt(11.6, 0);

// @FollowsBlueprint test-pure-unit
describe('the strain of a stand', () => {
  it('is nothing in the open, and weighs each clash by what it is with', () => {
    const measure = (around: Partial<Surroundings>) =>
      measureStrain(OUTLINE, { ...OPEN, ...around });
    expect(measure({})).toBe(0);
    for (const [around, strain] of [
      [{ forbidden: [UNDER_THE_TAG, UNDER_THE_COIN] }, 90],
      [{ taken: [UNDER_THE_TAG, UNDER_THE_COIN] }, 9],
      [{ avoided: [UNDER_THE_TAG, UNDER_THE_COIN] }, 0.9],
      [{ pieces: [UNDER_THE_TAG] }, 5],
      [{ pieces: [UNDER_THE_COIN] }, 0.004],
      [{ frame: boxAt(0, 0, 21.4, 40) }, 30],
      [{ shores: [boxAt(5, 0, 11.4, 40)] }, 0.6],
    ] as const)
      expect(measure(around)).toBeCloseTo(strain, PRECISION);
    expect(measureStrain({ ...OUTLINE, wakes: [UNDER_THE_TAG] }, OPEN)).toBeCloseTo(0.5, PRECISION);
  });
});

describe('the strain of a coin alone', () => {
  it('is the part of the strain of its stand that its tag has no hand in', () => {
    for (const around of [
      { forbidden: [UNDER_THE_COIN] },
      { taken: [UNDER_THE_COIN] },
      { avoided: [UNDER_THE_COIN] },
      { pieces: [UNDER_THE_COIN] },
      { frame: boxAt(0, 0, 21.4, 40) },
      { shores: [boxAt(5, 0, 11.4, 40)] },
    ]) {
      const room = { ...OPEN, ...around };
      const alone = measureStrain({ ...OUTLINE, tag: boxAt(5, 0) }, room);
      expect(alone).toBeGreaterThan(0);
      expect(measureCoinStrain(COIN, room)).toBeCloseTo(alone, PRECISION);
    }
    const everything = {
      ...OPEN,
      frame: boxAt(0, 0, 21.4, 40),
      shores: [boxAt(5, 0, 11.4, 40)],
      forbidden: [UNDER_THE_COIN],
      taken: [UNDER_THE_COIN],
      avoided: [UNDER_THE_COIN],
      pieces: [UNDER_THE_COIN],
    };
    expect(measureCoinStrain(COIN, everything)).toBeCloseTo(
      measureStrain({ ...OUTLINE, tag: boxAt(5, 0) }, everything),
      PRECISION,
    );
  });
});

describe('the least a shape spills', () => {
  it('is known from its centre, never above what its outline measures', () => {
    const around = { ...OPEN, frame: boxAt(0, 0, 10, 10), shores: [boxAt(0, 0, 8, 8)] };
    const room = measureHullRoom(TAG, around);
    expect(readLeastSpill({ x: 1, y: 1 }, room)).toBe(0);
    for (const across of [3.5, 4.5, 7]) {
      const whole = measureCoinStrain(boxAt(across, 0), around);
      const bound = readLeastSpill({ x: across, y: 0 }, room);
      expect(bound).toBeCloseTo(whole, 8);
      expect(bound).toBeLessThan(whole);
    }
  });
});
