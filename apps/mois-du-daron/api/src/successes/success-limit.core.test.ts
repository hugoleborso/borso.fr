import { describe, expect, it } from 'vitest';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { assertLimitIsNotReached } from './success-limit.core';

const MORNING = new Date('2027-01-12T08:00:00.000Z');
const EVENING = new Date('2027-01-12T20:00:00.000Z');
const NEXT_MORNING = new Date('2027-01-13T08:00:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('assertLimitIsNotReached', () => {
  it('refuses a second success of the same period', () => {
    expect(() => {
      assertLimitIsNotReached('daily', [MORNING], EVENING);
    }).toThrow(new CompetitionRefusalError('limit-reached'));
  });

  it('lets the success of the next period through', () => {
    expect(() => {
      assertLimitIsNotReached('daily', [MORNING], NEXT_MORNING);
    }).not.toThrow();
  });
});
