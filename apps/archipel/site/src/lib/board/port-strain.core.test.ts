import { describe, expect, it } from 'vitest';
import { type Shape, traceBox } from './board-shape.utils';
import { FORBIDDEN_WEIGHT, measureStrain, type Surroundings } from './port-strain.core';

const PRECISION = 9;
const boxAt = (across: number, down: number, width = 2, height = 2): Shape =>
  traceBox({ centre: { x: across, y: down }, width, height });
const OPEN: Surroundings = {
  frame: boxAt(0, 0, 40, 40),
  shores: [],
  forbidden: [],
  forbiddenWeight: FORBIDDEN_WEIGHT.eased,
  taken: [],
  takenPiers: [],
  land: [],
  corners: [],
  pieces: [],
};
const OUTLINE = {
  sign: boxAt(0, 0),
  traceWholePiers: () => [],
};
const BESIDE = boxAt(1.5, 0);
const FURTHER = boxAt(-1.6, 0);
const BOTH = [BESIDE, FURTHER];

function measure(around: Partial<Surroundings>): number {
  return measureStrain(OUTLINE, { ...OPEN, ...around });
}

// @FollowsBlueprint test-pure-unit
describe('the strain of a stand', () => {
  it('is nothing in the open, and weighs each clash by what it is with', () => {
    expect(measure({})).toBe(0);
    for (const [around, strain] of [
      [{ forbidden: BOTH }, 90],
      [{ forbidden: BOTH, forbiddenWeight: FORBIDDEN_WEIGHT.strict }, 900],
      [{ taken: BOTH }, 36],
      [{ corners: BOTH }, 1.8],
      [{ land: BOTH }, 0.9],
      [{ pieces: BOTH }, 36],
      [{ frame: boxAt(0.5, 0, 2.4, 40) }, 30],
      [{ shores: [boxAt(0.5, 0, 2.4, 40)] }, 1.5],
    ] as const)
      expect(measure(around)).toBeCloseTo(strain, PRECISION);
  });

  it('weighs a pier crossing the piers another port already has', () => {
    const outline = { ...OUTLINE, traceWholePiers: () => [boxAt(0, 10)] };
    const takenPiers = [boxAt(1.5, 10), boxAt(0, 10.8)];
    expect(measureStrain(outline, { ...OPEN, takenPiers })).toBeCloseTo(
      (0.5 + 1.2) * 30,
      PRECISION,
    );
  });

  it('adds up what a stand clashes with', () => {
    const around = { ...OPEN, taken: BOTH, pieces: BOTH };
    expect(measureStrain(OUTLINE, around)).toBeCloseTo(36 + 36, PRECISION);
  });

  it('stops counting once a stand strains as much as the best one', () => {
    const around = { ...OPEN, taken: BOTH, pieces: BOTH };
    expect(measureStrain(OUTLINE, around, 36.5)).toBeCloseTo(72, PRECISION);
    expect(measureStrain(OUTLINE, around, 30)).toBeCloseTo(36, PRECISION);
    expect(measureStrain(OUTLINE, { ...OPEN, forbidden: BOTH }, 40)).toBeCloseTo(50, PRECISION);
    const best = measureStrain(OUTLINE, { ...OPEN, taken: BOTH });
    expect(measureStrain(OUTLINE, around, best)).toBe(best);
    const lone = measureStrain(OUTLINE, { ...OPEN, forbidden: [BESIDE] });
    expect(measureStrain(OUTLINE, { ...OPEN, forbidden: BOTH }, lone)).toBe(lone);
  });
});
