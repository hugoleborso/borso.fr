import type { GameCache } from './game-cache.core';
import { selectActiveSeat, selectOwnSeat } from './game-screen.core';

type ResumeLabelKey = 'resume.lobby' | 'resume.game' | 'resume.ownTurn';

export interface ResumableGame {
  readonly code: string;
  readonly labelKey: ResumeLabelKey;
}

// @FollowsBlueprint core-view-projection
export function selectResumableGame(cache: GameCache | undefined): ResumableGame | null {
  if (cache === undefined || cache.status === 'finished') return null;
  const { code, status, view } = cache;
  const own = selectOwnSeat(view);
  if (own === null) return null;
  if (status === 'lobby') return { code, labelKey: 'resume.lobby' };
  return { code, labelKey: selectActiveSeat(view) === own ? 'resume.ownTurn' : 'resume.game' };
}
