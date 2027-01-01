import { describe, expect, it } from 'vitest';
import { selectGoalStarburstView } from './goal-starburst.core';

// @FollowsBlueprint test-pure-unit
describe('selectGoalStarburstView', () => {
  it.each([
    ['before', true, 'pickable'],
    ['running', true, 'locked'],
    ['over', true, 'shown'],
    ['before', false, 'shown'],
    ['running', false, 'shown'],
    ['over', false, 'shown'],
  ] as const)(
    'shows a goal in the phase "%s", changeable here: %s',
    (phase, isChangeable, view) => {
      expect(selectGoalStarburstView({ goalPoints: 300, phase, isChangeable })).toBe(view);
    },
  );

  it.each([
    ['before', 'pickable'],
    ['running', 'pickable'],
    ['over', 'hidden'],
  ] as const)(
    'offers a missing goal wherever it is, until the month is over: %s',
    (phase, view) => {
      for (const isChangeable of [true, false]) {
        expect(selectGoalStarburstView({ goalPoints: null, phase, isChangeable })).toBe(view);
      }
    },
  );
});
