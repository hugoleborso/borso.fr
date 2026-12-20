import type { ActionRecord } from '../action.types';
import type { GameSettings } from '../game-settings.types';

// @FollowsBlueprint domain-types-module
export interface ReplayLog {
  readonly code: string;
  readonly settings: GameSettings;
  readonly records: readonly ActionRecord[];
}
