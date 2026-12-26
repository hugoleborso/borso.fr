import type { CardId } from '@domain/review-event.core';
import { buildBlunderCardId } from './blunder-cards.core';
import { countBookPlies, type GameBook } from './game-book.core';
import type { GameAnalysis, PlayedGame } from './played-game.types';

// @FollowsBlueprint core-projection
export function dropBookBlunders(
  game: PlayedGame,
  analysis: GameAnalysis,
  book: GameBook,
  answeredCardIds: ReadonlySet<CardId>,
): GameAnalysis {
  if (analysis.grades === undefined) return analysis;
  const isAnswered = (ply: number) => answeredCardIds.has(buildBlunderCardId(game.id, ply));
  if (analysis.blunders.every(({ ply }) => isAnswered(ply))) return analysis;
  const bookPlies = countBookPlies(game.movesUci, book);
  return {
    ...analysis,
    blunders: analysis.blunders.filter(({ ply }) => ply >= bookPlies || isAnswered(ply)),
  };
}

export function listReplayableAnalyses(
  games: readonly PlayedGame[],
  analyses: readonly GameAnalysis[],
  book: GameBook,
  answeredCardIds: ReadonlySet<CardId>,
): GameAnalysis[] {
  const gameById = new Map(games.map((game) => [game.id, game]));
  return analyses.map((analysis) => {
    const game = gameById.get(analysis.id);
    return game === undefined ? analysis : dropBookBlunders(game, analysis, book, answeredCardIds);
  });
}
