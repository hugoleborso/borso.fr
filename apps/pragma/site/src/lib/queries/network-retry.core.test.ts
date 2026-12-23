import { describe, expect, it } from 'vitest';
import { selectRetryDelay } from '../live-invalidation.core';
import { NetworkDropError } from '../read-batch.core';
import { isReadAgainOnReturn, selectNetworkRetryDelay } from './network-retry.core';

const DROP = new NetworkDropError(new TypeError('Failed to fetch'));

// @FollowsBlueprint test-pure-unit
describe('selectNetworkRetryDelay', () => {
  it('reads again after a network drop, later at each failure', () => {
    expect(selectNetworkRetryDelay({ state: { error: DROP, errorUpdateCount: 1 } }, true)).toBe(
      selectRetryDelay(1),
    );
    expect(selectNetworkRetryDelay({ state: { error: DROP, errorUpdateCount: 3 } }, true)).toBe(
      selectRetryDelay(3),
    );
  });

  it('leaves alone a read that succeeded or that the server refused', () => {
    expect(selectNetworkRetryDelay({ state: { error: null, errorUpdateCount: 0 } }, true)).toBe(
      false,
    );
    const refusal = new Error('tasks 404');
    expect(selectNetworkRetryDelay({ state: { error: refusal, errorUpdateCount: 1 } }, true)).toBe(
      false,
    );
  });

  it('stops while nobody is in front of the page', () => {
    expect(selectNetworkRetryDelay({ state: { error: DROP, errorUpdateCount: 1 } }, false)).toBe(
      false,
    );
  });
});

function readOf(status: string, error: unknown, isStale: boolean) {
  return { state: { status, error, errorUpdateCount: 0 }, isStale: () => isStale };
}

describe('isReadAgainOnReturn', () => {
  it('asks again what the network dropped, whoever returns', () => {
    const dropped = readOf('error', new NetworkDropError(new TypeError('Failed to fetch')), false);
    expect(isReadAgainOnReturn(dropped, true)).toBe(true);
    expect(isReadAgainOnReturn(dropped, false)).toBe(true);
  });

  it('asks again a stale answer only when no live connection refreshes it', () => {
    expect(isReadAgainOnReturn(readOf('success', null, true), false)).toBe(true);
    expect(isReadAgainOnReturn(readOf('success', null, true), true)).toBe(false);
  });

  it('leaves alone a fresh answer, and a read the server refused', () => {
    expect(isReadAgainOnReturn(readOf('success', null, false), false)).toBe(false);
    expect(isReadAgainOnReturn(readOf('error', new Error('songs 404'), true), false)).toBe(false);
  });
});
