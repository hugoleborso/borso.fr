import type { RandomOutcome, Refusal } from '../action.types';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';

export interface PlayContext {
  readonly outcome: RandomOutcome | null;
  readonly at: string;
  readonly revision: number;
}

export interface Play {
  readonly refusal: Refusal | null;
  readonly apply: (context: PlayContext) => GameState;
}

function rejectRefusedPlay(): never {
  throw new IllegalStateError('A refused action cannot be applied');
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function refusePlay(refusal: Refusal): Play {
  return { refusal, apply: rejectRefusedPlay };
}

export function acceptPlay(apply: (context: PlayContext) => GameState): Play {
  return { refusal: null, apply };
}

export function decidePlay(
  refusal: Refusal | null,
  apply: (context: PlayContext) => GameState,
): Play {
  return refusal === null ? acceptPlay(apply) : refusePlay(refusal);
}

export function requireOutcome<TKey extends keyof RandomOutcome>(
  context: PlayContext,
  key: TKey,
): NonNullable<RandomOutcome[TKey]> {
  const drawn = context.outcome?.[key];
  if (drawn === undefined) {
    throw new IllegalStateError(`Record ${context.revision} lacks the outcome ${key}`);
  }
  return drawn;
}
