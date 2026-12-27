import { describe, expect, it } from 'vitest';
import type { Vote } from './competition.types';
import { decideTaskStatus } from './task-status.core';

const FIRST_POINTS_AT = new Date('2027-01-04T10:00:00.000Z');
const ONE_MILLISECOND_BEFORE_THE_CLOSE = new Date('2027-01-05T09:59:59.999Z');
const CLOSES_AT = new Date('2027-01-05T10:00:00.000Z');
const A_MONTH_LATER = new Date('2027-01-28T10:00:00.000Z');

const REFUSAL: Vote = { kind: 'refusal' };

function voteOf(points: number): Vote {
  return { kind: 'points', points };
}

// @FollowsBlueprint test-pure-unit
describe('decideTaskStatus', () => {
  it('keeps the vote open until 24 hours after the first points, then adopts the task', () => {
    const votes = [voteOf(30)];
    expect(decideTaskStatus(votes, FIRST_POINTS_AT, ONE_MILLISECOND_BEFORE_THE_CLOSE)).toEqual({
      kind: 'voting',
      closesAt: CLOSES_AT,
    });
    expect(decideTaskStatus(votes, FIRST_POINTS_AT, CLOSES_AT)).toEqual({
      kind: 'adopted',
      points: 30,
    });
  });

  it.each(['2026-12-26T10:00:00.000Z', '2026-12-31T22:59:59.999Z'])(
    'keeps a vote started in 2026, at %s, open until the Paris midnight of 1 January',
    (firstPointsAt) => {
      const midnight = new Date('2027-01-01T00:00:00+01:00');
      const justBefore = new Date(midnight.getTime() - 1);
      expect(decideTaskStatus([voteOf(30)], new Date(firstPointsAt), justBefore)).toEqual({
        kind: 'voting',
        closesAt: midnight,
      });
      expect(decideTaskStatus([voteOf(30)], new Date(firstPointsAt), midnight)).toEqual({
        kind: 'adopted',
        points: 30,
      });
    },
  );

  it('gives 24 hours to a vote started at the Paris midnight of 1 January', () => {
    const midnight = new Date('2027-01-01T00:00:00+01:00');
    expect(decideTaskStatus([voteOf(30)], midnight, midnight)).toEqual({
      kind: 'voting',
      closesAt: new Date('2027-01-02T00:00:00+01:00'),
    });
  });

  it.each([
    { amounts: [1, 2], mean: 2 },
    { amounts: [1, 1, 2], mean: 1 },
    { amounts: [1, 2, 2], mean: 2 },
    { amounts: [10, 20, 60], mean: 30 },
    { amounts: [100], mean: 100 },
  ])('values the votes $amounts at $mean, their mean rounded half up', ({ amounts, mean }) => {
    expect(decideTaskStatus(amounts.map(voteOf), FIRST_POINTS_AT, CLOSES_AT)).toEqual({
      kind: 'adopted',
      points: mean,
    });
  });

  it('leaves a single refusal out of the mean', () => {
    expect(decideTaskStatus([voteOf(10), REFUSAL, voteOf(20)], FIRST_POINTS_AT, CLOSES_AT)).toEqual(
      {
        kind: 'adopted',
        points: 15,
      },
    );
  });

  it('keeps the vote open without a closing time until someone gives points', () => {
    for (const votes of [[], [REFUSAL]]) {
      expect(decideTaskStatus(votes, null, A_MONTH_LATER)).toEqual({
        kind: 'voting',
        closesAt: null,
      });
    }
  });

  it('discards the task at the second refusal when nobody gave points', () => {
    expect(decideTaskStatus([REFUSAL, REFUSAL], null, FIRST_POINTS_AT)).toEqual({
      kind: 'discarded',
      reason: 'refused',
    });
  });

  it('discards the task at the second refusal, without waiting for the 24 hours', () => {
    expect(
      decideTaskStatus([REFUSAL, voteOf(50), REFUSAL], FIRST_POINTS_AT, FIRST_POINTS_AT),
    ).toEqual({
      kind: 'discarded',
      reason: 'refused',
    });
  });

  it('still names the refusals as the reason once the 24 hours have passed', () => {
    expect(decideTaskStatus([REFUSAL, REFUSAL], FIRST_POINTS_AT, CLOSES_AT)).toEqual({
      kind: 'discarded',
      reason: 'refused',
    });
  });

  it('discards the task after 24 hours when its only points became a refusal', () => {
    expect(decideTaskStatus([REFUSAL], FIRST_POINTS_AT, CLOSES_AT)).toEqual({
      kind: 'discarded',
      reason: 'no-points-vote',
    });
  });
});
