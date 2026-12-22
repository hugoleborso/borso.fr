import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { ANALYSIS_BATCH_SIZE } from './analysis-order.core';
import { buildBlunderCardId, listBlundersToReplay } from './blunder-cards.core';
import type { GameAnalysis, PlayedGame, TimeClass } from './played-game.types';

export type TimeClassFilter = TimeClass | 'all';
export type GameReviewKind = 'not-analysed' | 'nothing-to-replay' | 'to-replay' | 'replayed';

export interface GameReview {
  kind: GameReviewKind;
  count: number;
}

export interface TimeClassCount {
  timeClass: TimeClassFilter;
  count: number;
}

export type AnalysisOfferKind = 'first' | 'more' | 'all-analysed';

export interface AnalysisOffer {
  kind: AnalysisOfferKind;
  count: number;
}

const TIME_CLASSES: readonly TimeClass[] = ['rapid', 'blitz', 'bullet', 'daily'];

export function listTimeClassCounts(games: readonly PlayedGame[]): TimeClassCount[] {
  const counts = TIME_CLASSES.map((timeClass) => ({
    timeClass,
    count: games.filter((game) => game.timeClass === timeClass).length,
  }));
  return [{ timeClass: 'all', count: games.length }, ...counts.filter(({ count }) => count > 0)];
}

export function toTimeClassFilter(value: string): TimeClassFilter {
  return TIME_CLASSES.find((timeClass) => timeClass === value) ?? 'all';
}

export function filterGames(
  games: readonly PlayedGame[],
  timeClass: TimeClassFilter,
): readonly PlayedGame[] {
  return timeClass === 'all' ? games : games.filter((game) => game.timeClass === timeClass);
}

export function selectRecalledCardIds(
  events: readonly Pick<ReviewEvent, 'cardId' | 'outcome'>[],
): ReadonlySet<CardId> {
  return new Set(
    events.filter((event) => event.outcome === 'recalled').map((event) => event.cardId),
  );
}

// @FollowsBlueprint core-projection
export function projectGameReview(
  game: PlayedGame,
  analysis: GameAnalysis | undefined,
  recalledCardIds: ReadonlySet<CardId>,
): GameReview {
  if (analysis === undefined) return { kind: 'not-analysed', count: 0 };
  const blunders = listBlundersToReplay(game, analysis);
  if (blunders.length === 0) return { kind: 'nothing-to-replay', count: 0 };
  const count = blunders.filter(
    ({ ply }) => !recalledCardIds.has(buildBlunderCardId(game.id, ply)),
  ).length;
  return { kind: count === 0 ? 'replayed' : 'to-replay', count };
}

export function selectAnalysisOffer(
  games: readonly PlayedGame[],
  analyses: readonly GameAnalysis[],
): AnalysisOffer {
  const analysedIds = new Set(analyses.map((analysis) => analysis.id));
  const waitingCount = games.filter((game) => !analysedIds.has(game.id)).length;
  if (waitingCount === 0) return { kind: 'all-analysed', count: 0 };
  return {
    kind: waitingCount === games.length ? 'first' : 'more',
    count: Math.min(waitingCount, ANALYSIS_BATCH_SIZE),
  };
}
