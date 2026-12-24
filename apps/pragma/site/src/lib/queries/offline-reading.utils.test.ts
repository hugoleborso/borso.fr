import { describe, expect, it } from 'vitest';
import { isSongDetailBehindList, listWhen, selectProfileMemberId } from './offline-reading.utils';

// @FollowsBlueprint test-pure-unit
describe('selectProfileMemberId', () => {
  it('reads the member of a profile', () => {
    expect(selectProfileMemberId({ memberId: 'member-1' })).toBe('member-1');
  });

  it.each([undefined, null, 'member-1', {}, { memberId: 1 }])('reads no member from %j', (data) => {
    expect(selectProfileMemberId(data)).toBeNull();
  });
});

describe('isSongDetailBehindList', () => {
  it.each([
    [undefined, true],
    [{ dataUpdatedAt: 4 }, true],
    [{ dataUpdatedAt: 5 }, false],
    [{ dataUpdatedAt: 6 }, false],
  ])('for a copy %o and a list read at 5, answers %s', (detail, isBehind) => {
    expect(isSongDetailBehindList(detail, 5)).toBe(isBehind);
  });
});

describe('listWhen', () => {
  it('gives the items when they are wanted, and none otherwise', () => {
    expect(listWhen(true, ['a', 'b'])).toEqual(['a', 'b']);
    expect(listWhen(false, ['a', 'b'])).toEqual([]);
  });
});
