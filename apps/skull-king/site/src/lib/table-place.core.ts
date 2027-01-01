/** @Feature game */

import type { GameView } from './game-view.core';

export type TablePlace = Pick<GameView, 'currentRound' | 'phase'>;

function isTableStillAt(place: TablePlace, game: TablePlace): boolean {
  return place.currentRound === game.currentRound && place.phase === game.phase;
}

export interface MoveRefusalFacts {
  readonly refusal: Error | null;
  readonly leftFrom: TablePlace | undefined;
  readonly overtakenRefusal: Error | null;
  readonly game: TablePlace;
}

export interface MoveRefusalView {
  readonly isOvertakenNow: boolean;
  readonly shownRefusal: Error | null;
}

// @FollowsBlueprint core-view-projection
export function describeMoveRefusal(facts: MoveRefusalFacts): MoveRefusalView {
  const { refusal, leftFrom, overtakenRefusal, game } = facts;
  if (refusal === overtakenRefusal) return { isOvertakenNow: false, shownRefusal: null };
  const hasTableMoved = leftFrom !== undefined && !isTableStillAt(leftFrom, game);
  return { isOvertakenNow: refusal !== null && hasTableMoved, shownRefusal: refusal };
}
