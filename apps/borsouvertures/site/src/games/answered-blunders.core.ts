import type { CardId } from '@domain/review-event.core';
import { buildBlunderCardId } from './blunder-cards.core';
import type { GameAnalysis } from './played-game.types';

// @FollowsBlueprint core-decision
export function keepAnsweredBlunders(
  previous: GameAnalysis | undefined,
  found: GameAnalysis,
  answeredCardIds: ReadonlySet<CardId>,
): GameAnalysis {
  if (previous === undefined) return found;
  const foundPlies = new Set(found.blunders.map(({ ply }) => ply));
  const keptBlunders = previous.blunders.filter(
    ({ ply }) => !foundPlies.has(ply) && answeredCardIds.has(buildBlunderCardId(found.id, ply)),
  );
  return {
    ...found,
    analysedAt: previous.analysedAt,
    blunders: [...found.blunders, ...keptBlunders].toSorted((left, right) => left.ply - right.ply),
  };
}
