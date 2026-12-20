import type { SeatIndex } from '../game-settings.types';

export const RUSH_PAUSES = ['seven', 'knight', 'defender', 'roll-decisions'] as const;
export type RushPause = (typeof RUSH_PAUSES)[number];

export type RushClock =
  | { readonly kind: 'running'; readonly nextRollAt: string }
  | {
      readonly kind: 'paused';
      readonly reason: RushPause;
      readonly remainingMilliseconds: number;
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
