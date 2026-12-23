import { describe, expect, it } from 'vitest';
import { CompetitionRefusalError } from '../errors/competition-refusal.types';
import {
  assertCompetitionIsOpen,
  assertCompetitionIsRunning,
  assertGoalIsUnlocked,
} from './competition-gate.core';

const LAST_INSTANT_BEFORE = new Date('2026-12-31T22:59:59.999Z');
const FIRST_INSTANT = new Date('2026-12-31T23:00:00.000Z');
const LAST_INSTANT = new Date('2027-01-31T22:59:59.999Z');
const FIRST_INSTANT_AFTER = new Date('2027-01-31T23:00:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('assertCompetitionIsOpen', () => {
  it.each([LAST_INSTANT_BEFORE, LAST_INSTANT])('lets a write through at %s', (now) => {
    expect(() => {
      assertCompetitionIsOpen(now);
    }).not.toThrow();
  });

  it('refuses every write from the Paris midnight of 1 February 2027', () => {
    expect(() => {
      assertCompetitionIsOpen(FIRST_INSTANT_AFTER);
    }).toThrow(new CompetitionRefusalError('competition-over'));
  });
});

describe('assertGoalIsUnlocked', () => {
  it('lets a goal change until the last instant of December', () => {
    expect(() => {
      assertGoalIsUnlocked(LAST_INSTANT_BEFORE);
    }).not.toThrow();
  });

  it('locks the goal at the Paris midnight of 1 January 2027', () => {
    expect(() => {
      assertGoalIsUnlocked(FIRST_INSTANT);
    }).toThrow(new CompetitionRefusalError('goal-locked'));
  });

  it('says the month is over once it is', () => {
    expect(() => {
      assertGoalIsUnlocked(FIRST_INSTANT_AFTER);
    }).toThrow(new CompetitionRefusalError('competition-over'));
  });
});

describe('assertCompetitionIsRunning', () => {
  it.each([FIRST_INSTANT, LAST_INSTANT])('lets a declaration through at %s', (now) => {
    expect(() => {
      assertCompetitionIsRunning(now);
    }).not.toThrow();
  });

  it('refuses a declaration until the Paris midnight of 1 January 2027', () => {
    expect(() => {
      assertCompetitionIsRunning(LAST_INSTANT_BEFORE);
    }).toThrow(new CompetitionRefusalError('competition-not-started'));
  });

  it('says the month is over once it is', () => {
    expect(() => {
      assertCompetitionIsRunning(FIRST_INSTANT_AFTER);
    }).toThrow(new CompetitionRefusalError('competition-over'));
  });
});
