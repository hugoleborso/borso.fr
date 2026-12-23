import { describe, expect, it } from 'vitest';
import { SEED_MEMBERS } from './test-seed-fixture.core';
import { HABITS } from './test-seed-habits.core';

// @FollowsBlueprint test-pure-unit
describe('the habits of the seeded month', () => {
  it('give every member something to declare', () => {
    expect(new Set(HABITS.map(({ pseudo }) => pseudo))).toEqual(
      new Set(SEED_MEMBERS.map(({ pseudo }) => pseudo)),
    );
  });

  it('are refused by an admin who is not the author', () => {
    const refusals = HABITS.flatMap(({ pseudo, refusal }) =>
      refusal === undefined ? [] : [{ author: pseudo, refusedBy: refusal.refusedBy }],
    );
    expect(refusals).toEqual([{ author: 'Tondeuse', refusedBy: 'Perceuse' }]);
    expect(SEED_MEMBERS.find(({ pseudo }) => pseudo === 'Perceuse')?.isAdmin).toBe(true);
  });
});
