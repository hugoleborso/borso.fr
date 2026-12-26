import { describe, expect, it } from 'vitest';
import { buildReviewEvent } from '@/review/review.test-utils';
import { BLUNDERS_PAY_LESS_FROM_DAY, computeCardPoints, projectPoints } from './points.core';

const POSITION_KEY = 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -';
const DAY_BEFORE = '2026-12-26';
const NOW = new Date('2026-03-20T12:00:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('computeCardPoints', () => {
  it.each([
    [`move:albin-countergambit:${POSITION_KEY}`, 5],
    [`name:${POSITION_KEY}`, 7],
    ['trap:a', 15],
    ['tactic:a', 15],
    ['endgame:a', 15],
    ['pattern:a', 10],
    ['strategy:a', 15],
    ['word:a', 7],
    ['vision:a', 5],
    ['reflex:a', 15],
    ['blunder:a', 20],
    ['game:a', 30],
    ['unknown', 0],
  ])('pays %s its base points when its rating is unknown', (cardId, points) => {
    expect(
      computeCardPoints({ cardId, cardRating: null, skillRating: 1200, day: DAY_BEFORE }),
    ).toBe(points);
  });

  it.each([
    [800, 20],
    [1200, 20],
    [1300, 25],
    [1600, 40],
    [2400, 40],
  ])('pays a card rated %i against a 1200 reader %i points', (cardRating, points) => {
    const input = { cardId: 'blunder:a', cardRating, skillRating: 1200, day: DAY_BEFORE };
    expect(computeCardPoints(input)).toBe(points);
  });

  it.each([
    ['blunder:a', null, 10],
    ['blunder:a', 1400, 15],
    ['blunder:a', 2400, 20],
    ['game:a', null, 0],
    ['game:a', 2400, 0],
    ['tactic:a', null, 15],
    ['unknown', null, 0],
  ])('pays %s rated %s less, from the day blunders pay less, %i points', (...paid) => {
    const [cardId, cardRating, points] = paid;
    const day = BLUNDERS_PAY_LESS_FROM_DAY;
    expect(computeCardPoints({ cardId, cardRating, skillRating: 1200, day })).toBe(points);
  });
});

describe('projectPoints', () => {
  it('is empty before the first answer', () => {
    expect(projectPoints([], new Map(), NOW)).toEqual({ total: 0, pointsByDay: new Map() });
  });

  it('pays the first answer of a card per day, when it is recalled', () => {
    const events = [
      buildReviewEvent(1, 'blunder:a', '2026-03-01T08:00:00.000Z', 'missed'),
      buildReviewEvent(2, 'blunder:a', '2026-03-01T08:05:00.000Z', 'recalled'),
      buildReviewEvent(3, 'tactic:a', '2026-03-02T08:00:00.000Z', 'recalled'),
      buildReviewEvent(4, 'blunder:a', '2026-03-02T08:05:00.000Z', 'recalled'),
    ];
    expect(projectPoints(events, new Map(), NOW)).toEqual({
      total: 35,
      pointsByDay: new Map([
        ['2026-03-01', 0],
        ['2026-03-02', 35],
      ]),
    });
  });

  it('pays the same day whether the games of its blunders are on the device or not', () => {
    const events = ['a', 'b', 'c', 'd'].map((subject, index) =>
      buildReviewEvent(index, `blunder:${subject}`, '2026-03-19T08:00:00.000Z', 'recalled'),
    );
    const withGames = new Map(events.map((event) => [event.cardId, 1400]));
    expect(projectPoints(events, withGames, NOW)).toEqual(projectPoints(events, new Map(), NOW));
    expect(projectPoints(events, withGames, NOW).total).toBe(80);
  });

  it('pays an answer by the rule of its own day, whenever it is synced', () => {
    const late = new Date('2026-12-30T12:00:00.000Z');
    const events = [
      buildReviewEvent(1, 'blunder:a', '2026-12-26T08:00:00.000Z', 'recalled', {
        receivedAt: '2026-12-29T08:00:00.000Z',
      }),
      buildReviewEvent(2, 'game:x', '2026-12-26T08:01:00.000Z'),
      buildReviewEvent(3, 'blunder:b', '2026-12-27T08:00:00.000Z'),
      buildReviewEvent(4, 'game:y', '2026-12-27T08:01:00.000Z'),
    ];
    expect(projectPoints(events, new Map(), late)).toEqual({
      total: 60,
      pointsByDay: new Map([
        ['2026-12-26', 50],
        ['2026-12-27', 10],
      ]),
    });
  });

  it('pays a replayed game once ever, on the day of its first event', () => {
    const events = [
      buildReviewEvent(1, 'game:x', '2026-03-03T08:00:00.000Z', 'recalled'),
      buildReviewEvent(2, 'game:x', '2026-03-02T08:00:00.000Z', 'recalled'),
    ];
    expect(projectPoints(events, new Map(), NOW)).toEqual({
      total: 30,
      pointsByDay: new Map([['2026-03-02', 30]]),
    });
  });

  it('measures the difficulty against the rating he had before the answer', () => {
    const events = [
      buildReviewEvent(1, 'tactic:a', '2026-03-01T08:00:00.000Z', 'recalled'),
      buildReviewEvent(2, 'tactic:b', '2026-03-02T08:00:00.000Z', 'recalled'),
    ];
    const ratings = new Map([
      ['tactic:a', 1200],
      ['tactic:b', 1420],
    ]);
    const { pointsByDay } = projectPoints(events, ratings, NOW);
    expect([...pointsByDay]).toEqual([
      ['2026-03-01', 15],
      ['2026-03-02', 23],
    ]);
  });

  it('leaves the points of a past day still when later answers move the rating', () => {
    const past = buildReviewEvent(1, 'tactic:a', '2026-03-01T08:00:00.000Z', 'recalled');
    const later = Array.from({ length: 12 }, (_unused, index) =>
      buildReviewEvent(index + 2, `tactic:later${index}`, '2026-03-05T08:00:00.000Z', 'recalled'),
    );
    const ratings = new Map([past, ...later].map((event) => [event.cardId, 1400]));
    const before = projectPoints([past], ratings, NOW).pointsByDay.get('2026-03-01');
    const after = projectPoints([...later, past], ratings, NOW).pointsByDay.get('2026-03-01');
    expect(before).toBe(23);
    expect(after).toBe(23);
  });
});
