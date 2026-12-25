import { describe, expect, it } from 'vitest';
import {
  buildOrderAddressFromSession,
  isOrderReadyToEdit,
  selectOrderExitPath,
} from './setlist-order.core';

// @FollowsBlueprint test-pure-unit
describe('selectOrderExitPath', () => {
  it('returns to the session when the Order screen was opened from it', () => {
    expect(selectOrderExitPath('set-1', '/sessions/abc-1')).toBe('/sessions/abc-1');
  });

  it('returns to the setlist for anything else, so the address cannot send a member elsewhere', () => {
    expect(selectOrderExitPath('set-1', null)).toBe('/setlists/set-1');
    expect(selectOrderExitPath('set-1', 'https://example.com')).toBe('/setlists/set-1');
    expect(selectOrderExitPath('set-1', '//evil/sessions/a')).toBe('/setlists/set-1');
    expect(selectOrderExitPath('set-1', '/sessions/a/practice')).toBe('/setlists/set-1');
  });
});

describe('buildOrderAddressFromSession', () => {
  it('carries the session path in the back parameter', () => {
    expect(buildOrderAddressFromSession('set-1', 'abc')).toBe(
      '/setlists/set-1/order?back=%2Fsessions%2Fabc',
    );
  });
});

describe('isOrderReadyToEdit', () => {
  const STALE = {
    isFetchedAfterMount: false,
    hasKnownOrder: true,
    isOnline: true,
    waitingRoots: [],
  } as const;

  it('waits for the server while the phone is online and nothing waits', () => {
    expect(isOrderReadyToEdit(STALE)).toBe(false);
    expect(isOrderReadyToEdit({ ...STALE, waitingRoots: ['tasks'] })).toBe(false);
    expect(isOrderReadyToEdit({ ...STALE, isFetchedAfterMount: true })).toBe(true);
  });

  it('opens on the saved order with no network, or while a setlist change waits', () => {
    expect(isOrderReadyToEdit({ ...STALE, isOnline: false })).toBe(true);
    expect(isOrderReadyToEdit({ ...STALE, waitingRoots: ['setlists'] })).toBe(true);
  });

  it('stays closed when the phone holds no order at all', () => {
    expect(isOrderReadyToEdit({ ...STALE, isOnline: false, hasKnownOrder: false })).toBe(false);
  });
});
