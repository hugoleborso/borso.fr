import { describe, expect, it } from 'vitest';
import { selectProfileMemberId } from './signed-in-member.utils';

// @FollowsBlueprint test-pure-unit
describe('selectProfileMemberId', () => {
  it('reads the member of a profile', () => {
    expect(selectProfileMemberId({ memberId: 'member-1' })).toBe('member-1');
  });

  it.each([undefined, null, 'member-1', {}, { memberId: 1 }])('reads no member from %j', (data) => {
    expect(selectProfileMemberId(data)).toBeNull();
  });
});
