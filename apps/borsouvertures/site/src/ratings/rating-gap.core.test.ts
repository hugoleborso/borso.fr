import { describe, expect, it } from 'vitest';
import { buildReviewEvent } from '@/review/review.test-utils';
import { buildPlayedGames } from './played-game.test-utils';
import { projectRatingGaps, type RatingGapInput, selectRatingGapVerdict } from './rating-gap.core';

const NOW = new Date('2026-03-31T12:00:00.000Z');

function buildAnswers(
  opening: string,
  count: number,
  outcome: 'recalled' | 'missed',
  day = '2026-03-20',
  time = '08:00:00.000Z',
) {
  return Array.from({ length: count }, (_unused, index) =>
    buildReviewEvent(
      index,
      `trap:${opening}${day.replaceAll('-', '')}${index}`,
      `${day}T${time}`,
      outcome,
      { id: `${opening}-${day}-${index}` },
    ),
  );
}

function buildInput(overrides: Partial<RatingGapInput>): RatingGapInput {
  const input = { games: [], events: [], now: NOW, ...overrides };
  return {
    openingIdByGameId: new Map(input.games.map((game) => [game.id, game.id.replace(/\d+$/, '')])),
    ratingByCardId: new Map(input.events.map((event) => [event.cardId, 1200])),
    openingIdByCardId: new Map(
      input.events
        .filter((event) => !event.cardId.includes('nowhere'))
        .map((event) => [event.cardId, event.cardId.slice('trap:'.length).replace(/\d+$/, '')]),
    ),
    ...input,
  };
}

// @FollowsBlueprint test-pure-unit
describe('selectRatingGapVerdict', () => {
  it.each([
    [0, 100, null, 'training-ahead'],
    [0, 99, null, 'balanced'],
    [100, 0, null, 'games-ahead'],
    [99, 0, null, 'balanced'],
    [0, 50, 100, 'gap-closed'],
    [50, 0, -100, 'gap-closed'],
    [0, 51, 100, 'balanced'],
    [0, 50, 99, 'balanced'],
    [50, 50, null, 'both-high'],
    [50, 120, 200, 'both-high'],
    [49, 90, null, 'balanced'],
    [90, 49, null, 'balanced'],
  ] as const)('reads games %i and training %i after a gap of %s as %s', (...row) => {
    const [gameEdge, trainingEdge, previousGap, verdict] = row;
    expect(selectRatingGapVerdict(gameEdge, trainingEdge, previousGap)).toBe(verdict);
  });
});

describe('projectRatingGaps', () => {
  it('speaks of an opening lost in games and known in training', () => {
    const events = [
      ...buildAnswers('french', 8, 'recalled'),
      ...buildAnswers('nowhere', 8, 'missed'),
    ];
    const games = buildPlayedGames(8, 'french', { outcome: 'lost' });
    expect(projectRatingGaps(buildInput({ games, events }))).toEqual([
      {
        openingId: 'french',
        gameEdge: -267,
        trainingEdge: 0,
        gap: 267,
        verdict: 'training-ahead',
      },
    ]);
  });

  it('is silent under 8 games or 8 answers', () => {
    const events = [...buildAnswers('french', 8, 'recalled'), ...buildAnswers('caro', 7, 'missed')];
    const games = [
      ...buildPlayedGames(7, 'french', { outcome: 'lost' }),
      ...buildPlayedGames(8, 'caro', { outcome: 'lost' }),
      ...buildPlayedGames(8, 'untrained', { outcome: 'lost' }),
    ];
    expect(projectRatingGaps(buildInput({ games, events }))).toEqual([]);
  });

  it('measures the training against his rating over every opening', () => {
    const events = [
      ...buildAnswers('french', 8, 'recalled', '2026-03-20'),
      ...buildAnswers('caro', 8, 'missed', '2026-03-21'),
    ];
    const games = [
      ...buildPlayedGames(8, 'french', { outcome: 'drawn' }),
      ...buildPlayedGames(8, 'caro', { outcome: 'drawn' }),
    ];
    const gaps = projectRatingGaps(buildInput({ games, events }));
    expect(gaps.map((gap) => [gap.openingId, gap.trainingEdge, gap.gap, gap.verdict])).toEqual([
      ['french', 181, 181, 'training-ahead'],
      ['caro', -83, -83, 'balanced'],
    ]);
  });

  it('congratulates a gap that closed within the month', () => {
    const games = [
      ...buildPlayedGames(8, 'french', {
        outcome: 'lost',
        endedAt: '2026-03-01T12:00:00.000Z',
      }),
      ...buildPlayedGames(72, 'french', {
        outcome: 'drawn',
        endedAt: '2026-03-01T12:00:00.001Z',
      }),
    ];
    const events = buildAnswers('french', 8, 'recalled', '2026-03-01', '12:00:00.000Z');
    expect(projectRatingGaps(buildInput({ games, events }))).toEqual([
      { openingId: 'french', gameEdge: -38, trainingEdge: 0, gap: 38, verdict: 'gap-closed' },
    ]);
    const lateEvents = buildAnswers('french', 8, 'recalled', '2026-03-02');
    expect(projectRatingGaps(buildInput({ games, events: lateEvents }))[0]?.verdict).toBe(
      'balanced',
    );
  });

  it('measures the gap of last month as training minus games', () => {
    const events = [
      ...buildAnswers('french', 8, 'recalled', '2026-02-27'),
      ...buildAnswers('caro', 8, 'missed', '2026-02-28'),
    ];
    const games = [
      ...buildPlayedGames(8, 'caro', { outcome: 'drawn', opponentRating: 1383 }),
      ...buildPlayedGames(8, 'caro', {
        outcome: 'drawn',
        opponentRating: 1051,
        endedAt: '2026-03-15T12:00:00.000Z',
      }),
    ];
    expect(projectRatingGaps(buildInput({ games, events }))).toEqual([
      { openingId: 'caro', gameEdge: -83, trainingEdge: -83, gap: 0, verdict: 'gap-closed' },
    ]);
  });

  it('puts what needs an advice first, then the congratulations, then the widest gap', () => {
    const openings = ['twin', 'narrow', 'high', 'slack', 'closed', 'wide', 'wider'];
    const events = openings.flatMap((opening) =>
      buildAnswers(opening, 8, 'recalled', '2026-03-01'),
    );
    const buildDraws = (opening: string, opponentRating: number) =>
      buildPlayedGames(8, opening, { outcome: 'drawn', opponentRating });
    const games = [
      ...buildDraws('twin', 1310),
      ...buildDraws('narrow', 1310),
      ...buildDraws('high', 1320),
      ...buildDraws('slack', 1240),
      ...buildPlayedGames(8, 'closed', { outcome: 'lost' }),
      ...buildPlayedGames(8, 'closed9', { endedAt: '2026-03-15T12:00:00.000Z' }),
      ...buildDraws('wide', 1700),
      ...buildDraws('wider', 700),
    ];
    const ratingThatMovesNothing = -4000;
    const ratingByCardId = new Map(events.map((event) => [event.cardId, ratingThatMovesNothing]));
    const gaps = projectRatingGaps({ ...buildInput({ games, events }), ratingByCardId });
    expect(gaps.map((gap) => [gap.openingId, gap.gap, gap.verdict])).toEqual([
      ['wider', 600, 'training-ahead'],
      ['wide', -400, 'games-ahead'],
      ['closed', 0, 'gap-closed'],
      ['slack', 60, 'balanced'],
      ['high', -20, 'balanced'],
      ['narrow', -10, 'balanced'],
      ['twin', -10, 'balanced'],
    ]);
  });
});
