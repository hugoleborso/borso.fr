import type { Action } from '@domain/action.types';
import { COMMODITIES, type HandCardCounts } from '@domain/board/board.types';
import { readCount } from '@domain/rules/hand.core';
import type { SeatView } from '@domain/views/seat-view.types';
import type { BotPosition } from './bot-position.types';
import type { StyleWeights } from './bot-styles.core';
import { isBlocked } from './casual-bot.core';
import { projectSolidAction } from './expansion-value.core';

export const HELD_COMMODITY_VALUE = 0.3;
export const MOST_COUNTED_COMMODITIES = 5;
export const CHASE_BLOCKER_VALUE = 3;

function scoreCommodities(hand: HandCardCounts): number {
  return COMMODITIES.reduce(
    (value, commodity) =>
      value + HELD_COMMODITY_VALUE * Math.min(readCount(hand, commodity), MOST_COUNTED_COMMODITIES),
    0,
  );
}

// @FollowsBlueprint core-projection
export function projectExpertAction(
  view: SeatView,
  position: BotPosition,
  action: Action,
  weights: StyleWeights,
): BotPosition {
  const projected = projectSolidAction(view, position, action, weights);
  const kept = scoreCommodities(projected.hand) - scoreCommodities(position.hand);
  const chased = action.type === 'chase-blocker' && isBlocked(view) ? CHASE_BLOCKER_VALUE : 0;
  return { ...projected, bonus: projected.bonus + kept + chased };
}
