import type { Mode, PlayerColour } from '@domain/game-settings.types';
import type { GameCache } from './game-cache.core';
import { countOwnPoints, projectPanels, selectActiveSeat, selectOwnSeat } from './game-screen.core';

interface ResumableSeat {
  readonly colour: PlayerColour;
  readonly isBot: boolean;
}

export interface ResumableGame {
  readonly code: string;
  readonly status: 'lobby' | 'live';
  readonly mode: Mode;
  readonly seats: readonly ResumableSeat[];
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
    seats:
      cache.status === 'lobby'
        ? cache.table.map(({ colour, bot }) => ({ colour, isBot: bot !== null }))
        : projectPanels(cache).map(({ colour, botLevel }) => ({
            colour,
            isBot: botLevel !== null,
          })),
    points: countOwnPoints(view),
    pointTarget: view.settings.pointTarget,
    isOwnTurn: cache.status === 'live' && selectActiveSeat(view) === own,
  };
}
