import { describe, expect, it } from 'vitest';
import { isLeftUnread, selectReadFailure } from './read-failure.core';

const CUT = new Error('cut');

// @FollowsBlueprint test-pure-unit
describe('selectReadFailure', () => {
  it('gives the error of a read that failed', () => {
    expect(selectReadFailure({ status: 'error', error: CUT })).toEqual({
      status: 'error',
      error: CUT,
    });
  });

  it.each([
    undefined,
    { status: 'success', error: null },
    { status: 'pending', error: null },
  ] as const)('gives nothing for %o', (state) => {
    expect(selectReadFailure(state)).toBeNull();
  });
});

describe('isLeftUnread', () => {
  it.each([
    { status: 'pending', fetchStatus: 'idle', isUnread: true },
    { status: 'pending', fetchStatus: 'fetching', isUnread: false },
    { status: 'pending', fetchStatus: 'paused', isUnread: false },
    { status: 'success', fetchStatus: 'idle', isUnread: false },
    { status: 'error', fetchStatus: 'idle', isUnread: false },
  ] as const)('is $isUnread for a read $status and $fetchStatus', ({ isUnread, ...state }) => {
    expect(isLeftUnread(state)).toBe(isUnread);
  });
});
