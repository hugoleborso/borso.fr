import { describe, expect, it } from 'vitest';
import { COACH_PALETTES } from './coach-palette.core';

// @FollowsBlueprint test-pure-unit
describe('COACH_PALETTES', () => {
  it('gives each character an outline and a skin of its own', () => {
    expect(Object.entries(COACH_PALETTES).map(([id, { line, skin }]) => [id, line, skin])).toEqual([
      ['fighter', '#1c0932', '#ffdf75'],
      ['crown', '#17155c', '#ff8f2b'],
      ['flame', '#5b2c26', '#f0c98c'],
      ['grenadine', '#520527', '#fff4f8'],
    ]);
  });
});
