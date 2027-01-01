import { describe, expect, it } from 'vitest';
import { selectMemberToRemember, selectProfileMemberId } from './signed-in-member.utils';

// @FollowsBlueprint test-pure-unit
describe('selectProfileMemberId', () => {
  it('reads the member of a profile', () => {
    expect(selectProfileMemberId({ memberId: 'member-1' })).toBe('member-1');
  });

  it.each([undefined, null, 'member-1', {}, { memberId: 1 }])('reads no member from %j', (data) => {
    expect(selectProfileMemberId(data)).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectMemberToRemember', () => {
  const profile = { memberId: 'member-1' };
  const signedIn = { hasMarker: true, memberId: null };

  it.each(['added', 'updated'])('names the member of a profile just %s', (type) => {
    expect(selectMemberToRemember({ type, profile }, signedIn)).toBe('member-1');
    const other = { ...signedIn, memberId: 'member-2' };
    expect(selectMemberToRemember({ type, profile }, other)).toBe('member-1');
  });

  it('names nobody when the profile left, the member is known, or no session is open', () => {
    const news = { type: 'updated', profile };
    expect(selectMemberToRemember({ ...news, type: 'removed' }, signedIn)).toBeNull();
    expect(selectMemberToRemember(news, { ...signedIn, memberId: 'member-1' })).toBeNull();
    expect(selectMemberToRemember(news, { ...signedIn, hasMarker: false })).toBeNull();
    const unread = { ...news, profile: undefined };
    expect(selectMemberToRemember(unread, { hasMarker: true, memberId: 'member-1' })).toBeNull();
  });
});
