import type { ActionRecord } from '../action.types';
import type { GameSettings } from '../game-settings.types';
import type { GameState } from '../game-state.types';

// @FollowsBlueprint domain-types-module
export interface ReplayLog {
  readonly code: string;
  readonly settings: GameSettings;
  readonly records: readonly ActionRecord[];
}

export interface ReplayView {
  readonly revision: number;
  readonly state: GameState;
  readonly records: readonly ActionRecord[];
}
