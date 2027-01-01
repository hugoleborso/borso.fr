import { POINT_TARGET_BOUNDS, RUSH_CLOCK_BOUNDS } from '@domain/game-settings.types';
import type { LobbySettings } from '@site/lib/api.client';
import { TURN_TIMER_CHOICES } from '@site/lib/game-draft.core';

interface StepperRoom {
  readonly canDecrease: boolean;
  readonly canIncrease: boolean;
}

export interface RuleSteppers {
  readonly pointTarget: StepperRoom;
  readonly rushClock: StepperRoom;
  readonly turnTimer: StepperRoom;
}

function measureRoom(value: number, minimum: number, maximum: number): StepperRoom {
  return { canDecrease: value > minimum, canIncrease: value < maximum };
}

// @FollowsBlueprint core-view-projection
export function describeRuleSteppers(
  settings: Pick<LobbySettings, 'pointTarget' | 'rushClockSeconds' | 'turnTimerSeconds'>,
): RuleSteppers {
  const { pointTarget, rushClockSeconds, turnTimerSeconds } = settings;
  const timerIndex = TURN_TIMER_CHOICES.findIndex((choice) => choice === turnTimerSeconds);
  return {
    pointTarget: measureRoom(pointTarget, POINT_TARGET_BOUNDS.minimum, POINT_TARGET_BOUNDS.maximum),
    rushClock: measureRoom(rushClockSeconds, RUSH_CLOCK_BOUNDS.minimum, RUSH_CLOCK_BOUNDS.maximum),
    turnTimer: measureRoom(timerIndex, 0, TURN_TIMER_CHOICES.length - 1),
  };
}
