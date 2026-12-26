import { describe, expect, it } from 'vitest';
import { HEAT_STEPS } from '../../lib/heat-step.core';
import { selectHeatClass } from './heat-class.core';

// @FollowsBlueprint test-exhaustive-domain
describe('selectHeatClass', () => {
  it('gives each step its own colour', () => {
    expect(HEAT_STEPS.map(selectHeatClass)).toEqual([
      'text-sunk',
      'text-heat-1',
      'text-heat-2',
      'text-heat-3',
      'text-heat-4',
      'text-heat-5',
    ]);
  });
});
