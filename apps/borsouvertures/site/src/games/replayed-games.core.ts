import { buildTrainingCardId, type CardId, type ReviewEvent } from '@domain/review-event.core';
import { projectGameReview, selectRecalledCardIds } from './game-list.core';
import type { GameAnalysis, PlayedGame } from './played-game.types';

// @FollowsBlueprint domain-shared-selection
export function selectGamesFullyReplayed(
  events: readonly Pick<ReviewEvent, 'cardId' | 'outcome'>[],
  analyses: readonly GameAnalysis[],
  games: readonly PlayedGame[],
): CardId[] {
  const recalledCardIds = selectRecalledCardIds(events);
  const analysisById = new Map(analyses.map((analysis) => [analysis.id, analysis]));
  return games
    .filter(
      (game) =>
        projectGameReview(game, analysisById.get(game.id), recalledCardIds).kind === 'replayed',
    )
    .map((game) => buildTrainingCardId('game', game.id))
    .filter((cardId) => !recalledCardIds.has(cardId));
}
