import type { GameCache } from './game-cache.core';
import { selectOwnSeat } from './game-screen.core';

export type RematchStep = 'start' | 'wait' | 'join' | 'none';

// @FollowsBlueprint core-view-projection
export function selectRematchStep(cache: GameCache): RematchStep {
  const own = selectOwnSeat(cache.view);
  if (own === null) return 'none';
  if (cache.rematchCode !== null) return 'join';
  return own === cache.hostSeat ? 'start' : 'wait';
}

export function selectRematchToJoin(step: RematchStep, rematchCode: string | null): string | null {
  return step === 'join' ? rematchCode : null;
}
