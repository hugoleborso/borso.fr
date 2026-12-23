import { describe, expect, it } from 'vitest';
import { isPseudoAllowed } from '@domain/pseudo.core';
import { CLOSED_TASKS, OPEN_TASKS, SEED_MEMBERS } from './test-seed-fixture.core';

const VOTE_DAYS = 2;

// @FollowsBlueprint test-pure-unit
describe('the members of the seed', () => {
  it('have pseudos a sign-up accepts, and one of them has no goal', () => {
    expect(SEED_MEMBERS.every(({ pseudo }) => isPseudoAllowed(pseudo))).toBe(true);
    expect(SEED_MEMBERS.filter(({ goalPoints }) => goalPoints === null)).toHaveLength(1);
  });
});

describe('the tasks of the seed', () => {
  it('have a title each, so an assistant can name every one', () => {
    const titles = [...Object.values(CLOSED_TASKS), ...OPEN_TASKS].map(({ title }) => title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('are voted by admins only', () => {
    const adminPseudos = SEED_MEMBERS.filter(({ isAdmin }) => isAdmin).map(({ pseudo }) => pseudo);
    const voters = [...Object.values(CLOSED_TASKS), ...OPEN_TASKS].flatMap(({ votes }) =>
      Object.keys(votes),
    );
    expect(new Set(voters)).toEqual(new Set(adminPseudos));
  });

  it('close their vote before the month when they are not at the vote', () => {
    for (const { daysBeforeTheMonth } of Object.values(CLOSED_TASKS)) {
      expect(daysBeforeTheMonth).toBeGreaterThanOrEqual(VOTE_DAYS);
    }
  });
});
