import { describe, expect, it } from 'vitest';
import {
  LABEL_KEY_BY_TIME_CLASS_VIEW,
  readStanding,
  selectTileRating,
  selectTimeClassView,
  TIME_CLASS_VIEWS,
} from './progress-wording.core';

const PROVISIONAL = { key: 'progress.provisional', values: {} };
const NO_ANSWER = { value: null, notes: [{ key: 'progress.openings.no-answer', values: {} }] };

function countAnswers(count: number) {
  return { key: 'progress.openings.answers', values: { count } };
}

// @FollowsBlueprint test-pure-unit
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

describe('selectTileRating', () => {
  it('says nothing while it loads or before the first answer, and provisional under 5', () => {
    expect(selectTileRating(undefined)).toBeNull();
    expect(selectTileRating({ rating: 1200, answerCount: 0 })).toBeNull();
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
