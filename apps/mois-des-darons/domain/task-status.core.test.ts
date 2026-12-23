import { describe, expect, it } from 'vitest';
import type { Vote } from './competition.types';
import { decideTaskStatus } from './task-status.core';

const SUBMITTED_AT = new Date('2026-12-28T10:00:00.000Z');
const ONE_MILLISECOND_BEFORE_THE_CLOSE = new Date('2026-12-29T09:59:59.999Z');
const CLOSES_AT = new Date('2026-12-29T10:00:00.000Z');

const REFUSAL: Vote = { kind: 'refusal' };

function voteOf(points: number): Vote {
  return { kind: 'points', points };
}

// @FollowsBlueprint test-pure-unit
describe('decideTaskStatus', () => {
  it('keeps the vote open until 24 hours after the proposal, then adopts the task', () => {
    const votes = [voteOf(30)];
    expect(decideTaskStatus(votes, SUBMITTED_AT, ONE_MILLISECOND_BEFORE_THE_CLOSE)).toEqual({
      kind: 'voting',
      closesAt: CLOSES_AT,
    });
    expect(decideTaskStatus(votes, SUBMITTED_AT, CLOSES_AT)).toEqual({
      kind: 'adopted',
      points: 30,
    });
  });

  it.each([
    { amounts: [1, 2], mean: 2 },
    { amounts: [1, 1, 2], mean: 1 },
    { amounts: [1, 2, 2], mean: 2 },
    { amounts: [10, 20, 60], mean: 30 },
    { amounts: [100], mean: 100 },
  ])('values the votes $amounts at $mean, their mean rounded half up', ({ amounts, mean }) => {
    expect(decideTaskStatus(amounts.map(voteOf), SUBMITTED_AT, CLOSES_AT)).toEqual({
      kind: 'adopted',
      points: mean,
    });
  });

  it('leaves a single refusal out of the mean', () => {
    expect(decideTaskStatus([voteOf(10), REFUSAL, voteOf(20)], SUBMITTED_AT, CLOSES_AT)).toEqual({
      kind: 'adopted',
      points: 15,
    });
  });

  it('keeps the vote open after a single refusal', () => {
    expect(decideTaskStatus([REFUSAL], SUBMITTED_AT, SUBMITTED_AT)).toEqual({
      kind: 'voting',
      closesAt: CLOSES_AT,
    });
  });

  it('discards the task at the second refusal, without waiting for the 24 hours', () => {
    expect(decideTaskStatus([REFUSAL, voteOf(50), REFUSAL], SUBMITTED_AT, SUBMITTED_AT)).toEqual({
      kind: 'discarded',
      reason: 'refused',
    });
  });

  it('still names the refusals as the reason once the 24 hours have passed', () => {
    expect(decideTaskStatus([REFUSAL, REFUSAL], SUBMITTED_AT, CLOSES_AT)).toEqual({
      kind: 'discarded',
      reason: 'refused',
    });
  });

  it.each([
    { situation: 'no vote', votes: [] },
    { situation: 'one refusal alone', votes: [REFUSAL] },
  ])('discards the task after 24 hours with $situation', ({ votes }) => {
    expect(decideTaskStatus(votes, SUBMITTED_AT, CLOSES_AT)).toEqual({
      kind: 'discarded',
      reason: 'no-points-vote',
    });
  });
});
