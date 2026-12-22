import { describe, expect, it } from 'vitest';
import { selectMissionTone } from './mission-tone.core';

// @FollowsBlueprint test-pure-unit
describe('selectMissionTone', () => {
  it('gives each open mission its own tone and starts again after the third', () => {
    expect([0, 1, 2, 3].map((order) => selectMissionTone(order, false))).toEqual([
      'first',
      'second',
      'third',
      'first',
    ]);
  });

  it('gives every finished mission the same tone', () => {
    expect([0, 1].map((order) => selectMissionTone(order, true))).toEqual(['done', 'done']);
  });
});
