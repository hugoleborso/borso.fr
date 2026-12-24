import { describe, expect, it } from 'vitest';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { assertVoteIsOpen } from './vote-gate.core';

const FIRST_POINTS_AT = new Date('2026-12-28T09:00:00.000Z');
const LAST_INSTANT = new Date('2026-12-29T08:59:59.999Z');
const CLOSING_INSTANT = new Date('2026-12-29T09:00:00.000Z');
const STARTED = { firstPointsAt: FIRST_POINTS_AT };
const NOT_STARTED = { firstPointsAt: null };
const REFUSAL = { kind: 'refusal', points: null, castAt: FIRST_POINTS_AT } as const;

// @FollowsBlueprint test-pure-unit
describe('assertVoteIsOpen', () => {
  it('lets a vote through until the last instant of the 24 hours', () => {
    expect(() => {
      assertVoteIsOpen(STARTED, [REFUSAL], LAST_INSTANT);
    }).not.toThrow();
  });

  it('refuses a vote once the 24 hours are over', () => {
    expect(() => {
      assertVoteIsOpen(STARTED, [], CLOSING_INSTANT);
    }).toThrow(new CompetitionRefusalError('vote-closed'));
  });

  it('lets a vote through on a task without points, however old', () => {
    expect(() => {
      assertVoteIsOpen(NOT_STARTED, [REFUSAL], CLOSING_INSTANT);
    }).not.toThrow();
  });

  it('refuses a vote 24 hours after points cast before their instant was stored', () => {
    const points = { kind: 'points', points: 5, castAt: FIRST_POINTS_AT } as const;
    expect(() => {
      assertVoteIsOpen(NOT_STARTED, [points], CLOSING_INSTANT);
    }).toThrow(new CompetitionRefusalError('vote-closed'));
  });

  it('refuses a vote after the second refusal, before the 24 hours', () => {
    expect(() => {
      assertVoteIsOpen(STARTED, [REFUSAL, REFUSAL], FIRST_POINTS_AT);
    }).toThrow(new CompetitionRefusalError('vote-closed'));
  });

  it('refuses a vote on a task nobody proposed', () => {
    expect(() => {
      assertVoteIsOpen(null, [], FIRST_POINTS_AT);
    }).toThrow(new CompetitionRefusalError('task-not-found'));
  });
});
