import { describe, expect, it } from 'vitest';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { assertVoteIsOpen } from './vote-gate.core';

const SUBMITTED_AT = new Date('2026-12-28T09:00:00.000Z');
const LAST_INSTANT = new Date('2026-12-29T08:59:59.999Z');
const CLOSING_INSTANT = new Date('2026-12-29T09:00:00.000Z');
const REFUSAL = { kind: 'refusal', points: null } as const;

// @FollowsBlueprint test-pure-unit
describe('assertVoteIsOpen', () => {
  it('lets a vote through until the last instant of the 24 hours', () => {
    expect(() => {
      assertVoteIsOpen(SUBMITTED_AT, [REFUSAL], LAST_INSTANT);
    }).not.toThrow();
  });

  it('refuses a vote once the 24 hours are over', () => {
    expect(() => {
      assertVoteIsOpen(SUBMITTED_AT, [], CLOSING_INSTANT);
    }).toThrow(new CompetitionRefusalError('vote-closed'));
  });

  it('refuses a vote after the second refusal, before the 24 hours', () => {
    expect(() => {
      assertVoteIsOpen(SUBMITTED_AT, [REFUSAL, REFUSAL], SUBMITTED_AT);
    }).toThrow(new CompetitionRefusalError('vote-closed'));
  });

  it('refuses a vote on a task nobody proposed', () => {
    expect(() => {
      assertVoteIsOpen(null, [], SUBMITTED_AT);
    }).toThrow(new CompetitionRefusalError('task-not-found'));
  });
});
