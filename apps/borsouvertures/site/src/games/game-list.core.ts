import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { ANALYSIS_BATCH_SIZE, readAnalysedIds } from './analysis-order.core';
import { buildBlunderCardId, listBlundersToReplay } from './blunder-cards.core';
import type { GameAnalysis, PlayedGame, TimeClass } from './played-game.types';

export type TimeClassFilter = TimeClass | 'all';
export type GameReviewKind = 'not-analysed' | 'nothing-to-replay' | 'to-replay' | 'replayed';
export type SettledReviewKind = Exclude<GameReviewKind, 'to-replay'>;

export interface GameReview {
  kind: GameReviewKind;
  blunderCount: number;
  missCount: number;
}

export interface TimeClassCount {
  timeClass: TimeClassFilter;
  count: number;
}

export type AnalysisOfferKind = 'first' | 'more' | 'again';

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
  const nothingWaits = { blunderCount: 0, missCount: 0 };
  if (analysis === undefined) return { kind: 'not-analysed', ...nothingWaits };
  const blunders = listBlundersToReplay(game, analysis);
  if (blunders.length === 0) return { kind: 'nothing-to-replay', ...nothingWaits };
  const waiting = blunders.filter(
    ({ ply }) => !recalledCardIds.has(buildBlunderCardId(game.id, ply)),
  );
  const missCount = waiting.filter(({ kind }) => kind === 'miss').length;
  return {
    kind: waiting.length === 0 ? 'replayed' : 'to-replay',
    blunderCount: waiting.length - missCount,
    missCount,
  };
}

export function selectSettledReviewKind(kind: GameReviewKind): SettledReviewKind | null {
  return kind === 'to-replay' ? null : kind;
}

function selectOfferKind(newCount: number, gameCount: number): AnalysisOfferKind {
  if (newCount === 0) return 'again';
  return newCount === gameCount ? 'first' : 'more';
}

export function selectAnalysisOffer(
  games: readonly PlayedGame[],
  analyses: readonly GameAnalysis[],
): AnalysisOffer | null {
  const { analysedIds, gradedIds } = readAnalysedIds(analyses);
  const newCount = games.filter((game) => !analysedIds.has(game.id)).length;
  const waitingCount = games.filter((game) => !gradedIds.has(game.id)).length;
  if (waitingCount === 0) return null;
  return {
    kind: selectOfferKind(newCount, games.length),
    count: Math.min(waitingCount, ANALYSIS_BATCH_SIZE),
  };
}

export type GamesSection = 'list' | 'import';

export function selectShownSection(gameCount: number, chosen: GamesSection): GamesSection {
  return gameCount === 0 ? 'import' : chosen;
}
