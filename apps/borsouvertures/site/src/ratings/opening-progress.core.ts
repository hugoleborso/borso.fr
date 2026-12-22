import type { ReviewEvent } from '@domain/review-event.core';
import type { PlayedGame } from '@/games/played-game.types';
import { findCardSkill } from './card-skill.core';
import type { CardRatings } from './card-ratings.core';
import {
  type GamePerformance,
  projectOpeningPerformances,
  type TimeClassView,
} from './opening-performance.core';
import { mapOpeningNameById, type OpeningByKey, pickOpeningIds } from './opening-record.core';
import { projectRatingGaps, type RatingGap } from './rating-gap.core';
import {
  projectOpeningRatings,
  projectSkillRating,
  type TrainingStanding,
} from './training-rating.core';

const OTHER_OPENINGS_ID = 'other-openings';

export interface OpeningProgressInput {
  games: readonly PlayedGame[];
  events: readonly ReviewEvent[];
  ratingByCardId: CardRatings;
  openingByGameId: OpeningByKey;
  openingByCardId: OpeningByKey;
  view: TimeClassView;
  now: Date;
}

export interface OpeningProgressRow {
  openingId: string;
  openingName: string | null;
  games: GamePerformance | null;
  training: TrainingStanding | null;
  gap: RatingGap | null;
}

export interface OpeningProgress {
  training: TrainingStanding;
  games: GamePerformance;
  recentGames: GamePerformance;
  rows: OpeningProgressRow[];
}

function countGames(row: OpeningProgressRow): number {
  return row.games?.games ?? 0;
}

function countAnswers(row: OpeningProgressRow): number {
  return row.training?.answerCount ?? 0;
}

// @FollowsBlueprint core-projection
export function projectOpeningProgress(input: OpeningProgressInput): OpeningProgress {
  const { games, events, ratingByCardId, openingByGameId, openingByCardId, view, now } = input;
  const openingIdByGameId = pickOpeningIds(openingByGameId);
  const openingIdByCardId = pickOpeningIds(openingByCardId);
  const performances = projectOpeningPerformances(
    games,
    new Map(games.map((game) => [game.id, openingIdByGameId.get(game.id) ?? OTHER_OPENINGS_ID])),
    view,
  );
  const gamesByOpeningId = new Map(
    performances.openings.map((performance) => [performance.openingId, performance]),
  );
  const trainingByOpeningId = projectOpeningRatings(events, ratingByCardId, openingIdByCardId, now);
  const gapByOpeningId = new Map(
    projectRatingGaps({
      games,
      openingIdByGameId,
      events,
      ratingByCardId,
      openingIdByCardId,
      now,
    }).map((gap) => [gap.openingId, gap]),
  );
  const nameById = mapOpeningNameById([openingByGameId, openingByCardId]);
  const openingIds = [...new Set([...gamesByOpeningId.keys(), ...trainingByOpeningId.keys()])];
  return {
    training: projectSkillRating(
      events.filter((event) => findCardSkill(event.cardId) === 'openings'),
      ratingByCardId,
      now,
    ),
    games: performances.all,
    recentGames: performances.recent,
    rows: openingIds
      .map((openingId) => ({
        openingId,
        openingName: nameById.get(openingId) ?? null,
        games: gamesByOpeningId.get(openingId) ?? null,
        training: trainingByOpeningId.get(openingId) ?? null,
        gap: gapByOpeningId.get(openingId) ?? null,
      }))
      .toSorted(
        (left, right) =>
          countGames(right) - countGames(left) || countAnswers(right) - countAnswers(left),
      ),
  };
}

function foldForSearch(text: string): string {
  return text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase();
}

export function selectSearchedRows<Row extends { name: string }>(
  rows: readonly Row[],
  search: string,
  countWhenIdle: number,
): Row[] {
  const wanted = foldForSearch(search.trim());
  if (wanted === '') return rows.slice(0, countWhenIdle);
  return rows.filter((row) => foldForSearch(row.name).includes(wanted));
}
