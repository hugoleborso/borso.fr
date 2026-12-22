import { describe, expect, it } from 'vitest';
import { COACH_ARMS, describeArc, selectJuiceDrop } from './coach-figure.core';

const TWO_BENT_ARMS = /^\d+,\d+ \d+,\d+ \d+,\d+$/u;

// @FollowsBlueprint test-pure-unit
describe('describeArc', () => {
  it('centres a smile at the bottom of its circle', () => {
    const arc = describeArc(10, 0.25, 'bottom');
    expect(arc.turnDegrees).toBe(45);
    const [drawn, gap] = arc.dashArray.split(' ').map(Number);
    expect(drawn).toBeCloseTo(15.708, 3);
    expect(gap).toBeCloseTo(62.832, 3);
  });

  it('centres a frown at the top', () => {
    expect(describeArc(10, 0.5, 'top').turnDegrees).toBe(180);
  });
});

describe('COACH_ARMS', () => {
  it('gives every character six different poses', () => {
    for (const arms of Object.values(COACH_ARMS)) {
      const poses = Object.values(arms).map(({ left, right }) => `${left} | ${right}`);
      expect(new Set(poses).size).toBe(6);
      for (const { left, right } of Object.values(arms)) {
        expect(left).toMatch(TWO_BENT_ARMS);
        expect(right).toMatch(TWO_BENT_ARMS);
      }
    }
  });
});

describe('selectJuiceDrop', () => {
  it.each([
    [0, 48],
    [25, 36],
    [60, 19],
    [100, 0],
    [140, 0],
  ])('lowers the juice at %i percent of the day by %i', (goalPercent, drop) => {
    expect(selectJuiceDrop(goalPercent)).toBe(drop);
  });
});
