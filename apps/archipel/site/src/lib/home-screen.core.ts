import type { Mode, PlayerColour } from '@domain/game-settings.types';
import type { GameCache } from './game-cache.core';
import {
  countOwnPoints,
  listSeatColours,
  selectActiveSeat,
  selectOwnSeat,
} from './game-screen.core';

export interface ResumableGame {
  readonly code: string;
  readonly status: 'lobby' | 'live';
  readonly mode: Mode;
  readonly colours: readonly PlayerColour[];
  readonly points: number;
  readonly pointTarget: number;
  readonly isOwnTurn: boolean;
}

// @FollowsBlueprint core-view-projection
export function selectResumableGame(cache: GameCache | undefined): ResumableGame | null {
  if (cache === undefined || cache.status === 'finished') return null;
  const { view } = cache;
  const own = selectOwnSeat(view);
  if (own === null) return null;
  return {
    code: cache.code,
    status: cache.status,
    mode: view.settings.mode,
    colours:
      cache.status === 'lobby' ? cache.table.map((entry) => entry.colour) : listSeatColours(cache),
    points: countOwnPoints(view),
    pointTarget: view.settings.pointTarget,
    isOwnTurn: cache.status === 'live' && selectActiveSeat(view) === own,
  };
}
