import type { SeatIndex } from '../game-settings.types';
import type { PendingDecision } from '../game-state.types';

export type RushClock =
  | { readonly kind: 'running'; readonly nextRollAt: string }
  | {
      readonly kind: 'paused';
      readonly setAside: readonly PendingDecision[];
    };

// @FollowsBlueprint domain-types-module
export interface RushState {
  readonly interval: number;
  readonly clock: RushClock;
  readonly votedDone: readonly SeatIndex[];
  readonly nextBlockerMover: SeatIndex;
}

export interface RushAction {
  readonly type: 'vote-done';
}
