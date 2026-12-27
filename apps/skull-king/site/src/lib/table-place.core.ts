/** @Feature game */

import type { GameView } from './game-view.core';

export type TablePlace = Pick<GameView, 'currentRound' | 'phase'>;

// @FollowsBlueprint core-view-intent
export function isTableStillAt(place: TablePlace | undefined, game: TablePlace): boolean {
  return place?.currentRound === game.currentRound && place.phase === game.phase;
}
