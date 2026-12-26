import { describe, expect, it } from 'vitest';
import { HEAT_STEPS, selectHeatStep } from './heat-step.core';

// @FollowsBlueprint test-pure-unit
describe('selectHeatStep', () => {
  it('darkens by fifths of the highest value', () => {
    expect([0, 1, 20, 21, 40, 60, 80, 81, 100].map((value) => selectHeatStep(value, 100))).toEqual([
      'none',
      'faint',
      'faint',
      'light',
      'light',
      'medium',
      'strong',
      'darkest',
      'darkest',
    ]);
  });

  it('stays light over a highest value of nothing', () => {
    expect(selectHeatStep(0, 0)).toBe('none');
  });

  it('lists its steps from the lightest to the darkest', () => {
    expect(HEAT_STEPS).toEqual(['none', 'faint', 'light', 'medium', 'strong', 'darkest']);
  });
});
