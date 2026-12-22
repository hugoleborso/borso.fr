import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action, ActionType } from '@domain/action.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { canVoteDone } from './bot-view.core';

export const BEGINNER_WEIGHTS: Readonly<Record<ActionType, number>> = {
  roll: 100,
  'end-turn': 4,
  'pass-build-window': 4,
  'vote-done': 4,
  'place-settlement': 8,
  'place-city': 8,
  'place-road': 3,
  'place-ship': 2,
  'buy-development-card': 2,
  'play-development-card': 2,
  'trade-with-bank': 1,
  'improve-city': 4,
  'build-city-wall': 2,
  'build-defender': 2,
  'activate-defender': 2,
  'promote-defender': 1,
  'play-progress-card': 2,
  'chase-blocker': 1,
  'move-ship': 0,
  'move-defender': 0,
  'displace-defender': 0,
  'offer-trade': 0,
  'answer-trade': 0,
  'confirm-trade': 0,
  'withdraw-trade': 0,
  discard: 0,
  'move-blocker': 0,
  steal: 0,
  'choose-gold': 0,
  'choose-aqueduct-resource': 0,
  'choose-pillaged-city': 0,
  'relocate-defender': 0,
  'discard-progress-card': 0,
  'choose-progress-reward': 0,
  'give-commodity': 0,
  'give-cards': 0,
  'take-cards': 0,
  'take-progress-card': 0,
  'remove-defender': 0,
  'place-deserted-defender': 0,
};

// @FollowsBlueprint core-decision
export function chooseBeginnerMove(view: SeatView, draw: RandomDraw): Action | null {
  const moves: readonly Action[] = canVoteDone(view)
    ? [...view.legalActions, { type: 'vote-done' }]
    : view.legalActions;
  const total = moves.reduce((sum, action) => sum + BEGINNER_WEIGHTS[action.type], 0);
  const target = draw() * total;
  const picked = moves.reduce<{ readonly action: Action | null; readonly seen: number }>(
    (walk, action) => {
      if (walk.action !== null) return walk;
      const seen = walk.seen + BEGINNER_WEIGHTS[action.type];
      return { action: target < seen ? action : null, seen };
    },
    { action: null, seen: 0 },
  );
  return picked.action;
}
