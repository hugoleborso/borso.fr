import { POINT_TARGET_BOUNDS, RUSH_CLOCK_BOUNDS } from '@domain/game-settings.types';
import { TURN_TIMER_CHOICES } from '@site/lib/game-draft.core';
import { describe, expect, it } from 'vitest';
import { describeRuleSteppers } from './create-rules.core';

const BOTH_WAYS = { canDecrease: true, canIncrease: true };
const UP_ONLY = { canDecrease: false, canIncrease: true };
const DOWN_ONLY = { canDecrease: true, canIncrease: false };
const MIDDLE = {
  pointTarget: POINT_TARGET_BOUNDS.minimum + 1,
  rushClockSeconds: RUSH_CLOCK_BOUNDS.minimum + 1,
  turnTimerSeconds: TURN_TIMER_CHOICES[1],
};

// @FollowsBlueprint test-pure-unit
describe('describeRuleSteppers', () => {
  it('steps both ways between the bounds', () => {
    expect(describeRuleSteppers(MIDDLE)).toStrictEqual({
      pointTarget: BOTH_WAYS,
      rushClock: BOTH_WAYS,
      turnTimer: BOTH_WAYS,
    });
  });

  it('only steps up from the lowest value', () => {
    expect(
      describeRuleSteppers({
        pointTarget: POINT_TARGET_BOUNDS.minimum,
        rushClockSeconds: RUSH_CLOCK_BOUNDS.minimum,
        turnTimerSeconds: TURN_TIMER_CHOICES[0],
      }),
    ).toStrictEqual({ pointTarget: UP_ONLY, rushClock: UP_ONLY, turnTimer: UP_ONLY });
  });

  it('only steps down from the highest value', () => {
    expect(
      describeRuleSteppers({
        pointTarget: POINT_TARGET_BOUNDS.maximum,
        rushClockSeconds: RUSH_CLOCK_BOUNDS.maximum,
        turnTimerSeconds: TURN_TIMER_CHOICES.at(-1) ?? null,
      }),
    ).toStrictEqual({ pointTarget: DOWN_ONLY, rushClock: DOWN_ONLY, turnTimer: DOWN_ONLY });
  });
});
