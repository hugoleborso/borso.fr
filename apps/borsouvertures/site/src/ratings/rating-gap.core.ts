import { type CardId, type ReviewEvent, selectReplayInstant } from '@domain/review-event.core';
import type { PlayedGame } from '@/games/played-game.types';
import { projectOpeningPerformances } from './opening-performance.core';
import { projectOpeningRatings, projectSkillRating } from './training-rating.core';

export const GAP_THAT_SPEAKS = 100;
export const FEWEST_GAMES_FOR_A_GAP = 8;
export const FEWEST_ANSWERS_FOR_A_GAP = 8;

const CLOSED_GAP = 50;
const HIGH_EDGE = 50;
const DAYS_LOOKED_BACK = 30;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export type RatingGapVerdict =
  | 'training-ahead'
  | 'games-ahead'
  | 'both-high'
  | 'gap-closed'
  | 'balanced';

export interface RatingGapInput {
  games: readonly PlayedGame[];
  openingIdByGameId: ReadonlyMap<string, string>;
  events: readonly ReviewEvent[];
  ratingByCardId: ReadonlyMap<CardId, number>;
  openingIdByCardId: ReadonlyMap<CardId, string>;
  now: Date;
}

interface OpeningEdges {
  openingId: string;
  gameEdge: number;
  trainingEdge: number;
}

export interface RatingGap extends OpeningEdges {
  gap: number;
  verdict: RatingGapVerdict;
}

const RANK_BY_VERDICT = {
  'training-ahead': 0,
  'games-ahead': 0,
  'gap-closed': 1,
  'both-high': 2,
  balanced: 3,
} as const satisfies Record<RatingGapVerdict, number>;

function measureOpeningEdges(input: RatingGapInput): OpeningEdges[] {
  const ratings = projectOpeningRatings(
    input.events,
    input.ratingByCardId,
    input.openingIdByCardId,
    input.now,
  );
  const overall = projectSkillRating(
    input.events.filter((event) => input.openingIdByCardId.has(event.cardId)),
    input.ratingByCardId,
    input.now,
  );
  const performances = projectOpeningPerformances(input.games, input.openingIdByGameId, 'all');
  return performances.openings.flatMap(({ openingId, games, performanceMinusOwnRating }) => {
    const training = ratings.get(openingId);
    const gameEdge = games < FEWEST_GAMES_FOR_A_GAP ? null : performanceMinusOwnRating;
    if (
      training === undefined ||
      gameEdge === null ||
      training.answerCount < FEWEST_ANSWERS_FOR_A_GAP
    ) {
      return [];
    }
    return {
      openingId,
      gameEdge,
      trainingEdge: training.rating - overall.rating,
    };
  });
}

export function selectRatingGapVerdict(
  gameEdge: number,
  trainingEdge: number,
  previousGap: number | null,
): RatingGapVerdict {
  const gap = trainingEdge - gameEdge;
  if (gap >= GAP_THAT_SPEAKS) return 'training-ahead';
  if (gap <= -GAP_THAT_SPEAKS) return 'games-ahead';
  const wasWide = Math.abs(previousGap ?? 0) >= GAP_THAT_SPEAKS;
  if (wasWide && Math.abs(gap) <= CLOSED_GAP) return 'gap-closed';
  return Math.min(gameEdge, trainingEdge) >= HIGH_EDGE ? 'both-high' : 'balanced';
}

function selectInputAsOf(input: RatingGapInput, instant: Date): RatingGapInput {
  return {
    ...input,
    games: input.games.filter((game) => Date.parse(game.endedAt) <= instant.getTime()),
    events: input.events.filter(
      (event) => selectReplayInstant(event, input.now).getTime() <= instant.getTime(),
    ),
  };
}

// @FollowsBlueprint core-projection
export function projectRatingGaps(input: RatingGapInput): RatingGap[] {
  const monthAgo = new Date(input.now.getTime() - DAYS_LOOKED_BACK * MILLISECONDS_PER_DAY);
  const previousGapByOpeningId = new Map(
    measureOpeningEdges(selectInputAsOf(input, monthAgo)).map((edges) => [
      edges.openingId,
      edges.trainingEdge - edges.gameEdge,
    ]),
  );
  return measureOpeningEdges(input)
    .map((edges) => ({
      ...edges,
      gap: edges.trainingEdge - edges.gameEdge,
      verdict: selectRatingGapVerdict(
        edges.gameEdge,
        edges.trainingEdge,
        previousGapByOpeningId.get(edges.openingId) ?? null,
      ),
    }))
    .toSorted(
      (left, right) =>
        RANK_BY_VERDICT[left.verdict] - RANK_BY_VERDICT[right.verdict] ||
        Math.abs(right.gap) - Math.abs(left.gap) ||
        left.openingId.localeCompare(right.openingId, 'en'),
    );
}
