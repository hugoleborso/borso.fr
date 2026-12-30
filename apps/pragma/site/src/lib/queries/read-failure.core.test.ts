import { describe, expect, it } from 'vitest';
import {
  isJustLeftUnread,
  isLeftUnread,
  isStillLeftUnread,
  selectReadFailure,
} from './read-failure.core';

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

// @FollowsBlueprint test-pure-unit
describe('isJustLeftUnread', () => {
  it('holds when an update leaves a read with no answer and nothing on its way', () => {
    const unread = { state: { status: 'pending', fetchStatus: 'idle' } } as const;
    const reading = { state: { status: 'pending', fetchStatus: 'fetching' } } as const;
    expect(isJustLeftUnread({ type: 'updated', query: unread })).toBe(true);
    expect(isJustLeftUnread({ type: 'added', query: unread })).toBe(false);
    expect(isJustLeftUnread({ type: 'updated', query: reading })).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isStillLeftUnread', () => {
  it('holds for the read that was left, until something reads it', () => {
    const left = { queryHash: 'songs', state: { status: 'pending', fetchStatus: 'idle' } } as const;
    const reading = { ...left, state: { status: 'pending', fetchStatus: 'fetching' } } as const;
    expect(isStillLeftUnread(left, 'songs')).toBe(true);
    expect(isStillLeftUnread(left, 'bars')).toBe(false);
    expect(isStillLeftUnread(reading, 'songs')).toBe(false);
  });
});
