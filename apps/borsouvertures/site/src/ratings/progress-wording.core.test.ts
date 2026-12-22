import { describe, expect, it } from 'vitest';
import type { GamePerformance } from './opening-performance.core';
import {
  formatEdge,
  LABEL_KEY_BY_TIME_CLASS_VIEW,
  readPerformance,
  readStanding,
  selectTileRating,
  selectTimeClassView,
  TIME_CLASS_VIEWS,
} from './progress-wording.core';

const PROVISIONAL = { key: 'progress.provisional', values: {} };
const NO_ANSWER = { value: null, notes: [{ key: 'progress.openings.no-answer', values: {} }] };
const NO_GAME = { value: null, notes: [{ key: 'progress.openings.no-game', values: {} }] };

function countAnswers(count: number) {
  return { key: 'progress.openings.answers', values: { count } };
}

function countGames(count: number) {
  return { key: 'progress.openings.games-count', values: { count } };
}

function buildPerformance(change: Partial<GamePerformance> = {}): GamePerformance {
  return {
    games: 20,
    wins: 10,
    draws: 0,
    losses: 10,
    performance: 1345,
    performanceMinusOwnRating: 45,
    anchorTimeClass: 'rapid',
    hasMixedTimeClasses: false,
    isProvisional: false,
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('formatEdge', () => {
  it('signs a gain and a loss, and leaves zero bare', () => {
    expect([12, 0, -7].map(formatEdge)).toEqual(['+12', '0', '-7']);
  });
});

describe('selectTimeClassView', () => {
  it('reads each cadence, and all of them for anything else', () => {
    expect(TIME_CLASS_VIEWS.map(selectTimeClassView)).toEqual([
      'all',
      'rapid',
      'blitz',
      'bullet',
      'daily',
    ]);
    expect(selectTimeClassView('hourly')).toBe('all');
    expect(new Set(Object.values(LABEL_KEY_BY_TIME_CLASS_VIEW)).size).toBe(5);
  });
});

describe('readStanding', () => {
  it('has no figure before the first answer', () => {
    expect(readStanding(null)).toEqual(NO_ANSWER);
    expect(readStanding({ rating: 1200, answerCount: 0 })).toEqual(NO_ANSWER);
  });

  it('says a rating of a few answers is provisional', () => {
    expect(readStanding({ rating: 1240, answerCount: 4 })).toEqual({
      value: '1240',
      notes: [countAnswers(4), PROVISIONAL],
    });
    expect(readStanding({ rating: 1240, answerCount: 5 })).toEqual({
      value: '1240',
      notes: [countAnswers(5)],
    });
  });
});

describe('readPerformance', () => {
  const scale = { key: 'progress.openings.scale.rapid', values: { rating: 1345 } };

  it('has no figure before the first game', () => {
    expect(readPerformance(null)).toEqual(NO_GAME);
    expect(readPerformance(buildPerformance({ games: 0 }))).toEqual(NO_GAME);
  });

  it.each([{ performance: null }, { performanceMinusOwnRating: null }, { anchorTimeClass: null }])(
    'counts the games when they are too few for a figure, %o',
    (change) => {
      expect(readPerformance(buildPerformance({ games: 3, ...change }))).toEqual({
        value: null,
        notes: [countGames(3), { key: 'progress.openings.too-few', values: { count: 5 } }],
      });
    },
  );

  it('gives the edge first, then the rating and its scale', () => {
    expect(readPerformance(buildPerformance())).toEqual({
      value: '+45',
      notes: [countGames(20), scale],
    });
    expect(readPerformance(buildPerformance({ games: 6, isProvisional: true }))).toEqual({
      value: '+45',
      notes: [countGames(6), PROVISIONAL, scale],
    });
  });
});

describe('selectTileRating', () => {
  it('says a rating is not known before the first answer, provisional under 5, and nothing while it loads', () => {
    expect(selectTileRating(undefined)).toBeNull();
    expect(selectTileRating({ rating: 1200, answerCount: 0 })).toEqual({
      key: 'train.rating.unknown',
      values: {},
    });
    expect(selectTileRating({ rating: 1240, answerCount: 4 })).toEqual({
      key: 'train.rating.provisional',
      values: { rating: 1240 },
    });
    expect(selectTileRating({ rating: 1240, answerCount: 5 })).toEqual({
      key: 'train.rating.known',
      values: { rating: 1240 },
    });
  });
});
