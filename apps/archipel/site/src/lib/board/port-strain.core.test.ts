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
  sail: boxAt(0, 0),
  hull: boxAt(10, 0),
  tracePiers: () => [],
  traceWholePiers: () => [],
};
const UNDER_THE_SAIL = boxAt(1.5, 0);
const UNDER_THE_HULL = boxAt(11.6, 0);
const BOTH = [UNDER_THE_SAIL, UNDER_THE_HULL];

// @FollowsBlueprint test-pure-unit
describe('the strain of a stand', () => {
  it('is nothing in the open, and weighs each clash by what it is with', () => {
    const measure = (around: Partial<Surroundings>) =>
      measureStrain(OUTLINE, { ...OPEN, ...around });
    expect(measure({})).toBe(0);
    for (const [around, strain] of [
      [{ forbidden: BOTH }, 90],
      [{ forbidden: BOTH, forbiddenWeight: FORBIDDEN_WEIGHT.strict }, 900],
      [{ taken: BOTH }, 36],
      [{ corners: BOTH }, 1.8],
      [{ land: [UNDER_THE_SAIL] }, 0.3],
      [{ land: [UNDER_THE_HULL] }, 0.4],
      [{ pieces: [UNDER_THE_SAIL] }, 20],
      [{ pieces: [UNDER_THE_HULL] }, 0.4],
      [{ frame: boxAt(0, 0, 21.4, 40) }, 30],
      [{ frame: boxAt(10, 0, 21.4, 40) }, 30],
      [{ shores: [boxAt(5, 0, 11.4, 40)] }, 0.3],
    ] as const)
      expect(measure(around)).toBeCloseTo(strain, PRECISION);
    expect(measureStrain({ ...OUTLINE, tracePiers: () => [UNDER_THE_SAIL] }, OPEN)).toBeCloseTo(
      0.5,
      PRECISION,
    );
  });

  it('weighs a pier crossing the piers another port already has', () => {
    const outline = { ...OUTLINE, traceWholePiers: () => [boxAt(0, 10)] };
    const takenPiers = [boxAt(1.5, 10), boxAt(0, 10.8)];
    expect(measureStrain(outline, { ...OPEN, takenPiers })).toBeCloseTo(
      (0.5 + 1.2) * 10,
      PRECISION,
    );
  });

  it('adds up what a stand clashes with', () => {
    const around = { ...OPEN, taken: BOTH, pieces: BOTH };
    expect(measureStrain(OUTLINE, around)).toBeCloseTo(36 + 20.4, PRECISION);
  });

  it('stops counting once a stand strains as much as the best one', () => {
    const around = { ...OPEN, taken: BOTH, pieces: BOTH };
    expect(measureStrain(OUTLINE, around, 36.5)).toBeCloseTo(56.4, PRECISION);
    expect(measureStrain(OUTLINE, around, 30)).toBeCloseTo(36, PRECISION);
    expect(measureStrain(OUTLINE, { ...OPEN, forbidden: BOTH }, 40)).toBeCloseTo(50, PRECISION);
    const best = measureStrain(OUTLINE, { ...OPEN, taken: BOTH });
    expect(measureStrain(OUTLINE, around, best)).toBe(best);
    const lone = measureStrain(OUTLINE, { ...OPEN, forbidden: [UNDER_THE_SAIL] });
    expect(measureStrain(OUTLINE, { ...OPEN, forbidden: BOTH }, lone)).toBe(lone);
  });
});
