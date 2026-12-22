import { describe, expect, it } from 'vitest';
import { chooseGroupOffer } from './group-offer.core';

const HUMANS = ['ada', 'bob'] as const;

// @FollowsBlueprint test-pure-unit
describe('the group a finished table offers its reader', () => {
  it('offers to make a group to someone who sat at a table that has none', () => {
    expect(chooseGroupOffer({ groupId: null, humanIds: HUMANS }, 'bob', false)).toBe('make');
  });

  it('offers nothing to make to a spectator or a reader without a session', () => {
    expect(chooseGroupOffer({ groupId: null, humanIds: HUMANS }, 'carl', false)).toBeNull();
    expect(chooseGroupOffer({ groupId: null, humanIds: HUMANS }, null, false)).toBeNull();
  });

  it('opens the group of the table to its members only', () => {
    expect(chooseGroupOffer({ groupId: 'g', humanIds: HUMANS }, 'carl', true)).toBe('open');
    expect(chooseGroupOffer({ groupId: 'g', humanIds: HUMANS }, 'ada', false)).toBeNull();
    expect(chooseGroupOffer({ groupId: 'g', humanIds: HUMANS }, null, false)).toBeNull();
  });
});
