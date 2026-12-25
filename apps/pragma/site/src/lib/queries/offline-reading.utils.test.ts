import { describe, expect, it } from 'vitest';
import { listWhen, selectProfileMemberId } from './offline-reading.utils';

// @FollowsBlueprint test-pure-unit
describe('selectProfileMemberId', () => {
  it('reads the member of a profile', () => {
    expect(selectProfileMemberId({ memberId: 'member-1' })).toBe('member-1');
  });

  it.each([undefined, null, 'member-1', {}, { memberId: 1 }])('reads no member from %j', (data) => {
    expect(selectProfileMemberId(data)).toBeNull();
  });
});

describe('listWhen', () => {
  it('gives the items when they are wanted, and none otherwise', () => {
    expect(listWhen(true, ['a', 'b'])).toEqual(['a', 'b']);
    expect(listWhen(false, ['a', 'b'])).toEqual([]);
  });
});
