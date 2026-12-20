import type { SeatIndex } from '../game-settings.types';

// @FollowsBlueprint domain-types-module
export interface RushState {
  readonly interval: number;
  readonly nextRollAt: string | null;
  readonly remainingMillisecondsAtPause: number | null;
  readonly votedDone: readonly SeatIndex[];
  readonly nextBlockerMover: SeatIndex;
}

export interface RushAction {
  readonly type: 'vote-done';
}
