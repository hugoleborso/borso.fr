import { describe, expect, it } from 'vitest';
import {
  isSignInUpdate,
  isSongDetailBehindList,
  selectProfileMemberId,
} from './offline-reading.utils';

const SESSION_HASH = '["auth","session"]';
const SIGN_IN = {
  eventType: 'updated',
  actionType: 'success',
  queryHash: SESSION_HASH,
  data: { authenticated: true },
} as const;

// @FollowsBlueprint test-pure-unit
describe('isSignInUpdate', () => {
  it('recognises the session probe turning authenticated', () => {
    expect(isSignInUpdate(SIGN_IN, SESSION_HASH)).toBe(true);
  });

  it.each([
    ['another event', { ...SIGN_IN, eventType: 'added' }],
    ['another action', { ...SIGN_IN, actionType: 'fetch' }],
    ['no action', { ...SIGN_IN, actionType: undefined }],
    ['another query', { ...SIGN_IN, queryHash: '["songs","list"]' }],
    ['a signed-out probe', { ...SIGN_IN, data: { authenticated: false } }],
    ['no data', { ...SIGN_IN, data: null }],
    ['a value that is not a probe', { ...SIGN_IN, data: true }],
    ['an object without the field', { ...SIGN_IN, data: {} }],
  ])('ignores %s', (_case, update) => {
    expect(isSignInUpdate(update, SESSION_HASH)).toBe(false);
  });
});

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
