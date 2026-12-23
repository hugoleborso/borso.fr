import { describe, expect, it } from 'vitest';
import { selectRetryDelay } from '../live-invalidation.core';
import { NetworkDropError } from '../read-batch.core';
import { selectNetworkRetryDelay } from './network-retry.core';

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
