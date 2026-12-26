import { describe, expect, it } from 'vitest';
import { ApiError } from '../api.client';
import { bandListKey } from '../band/band-lists.core';
import { NetworkDropError } from '../read-batch.core';
import { isReadAgainOnReturn, selectNetworkRetryDelay } from './network-retry.core';

const DROP = new NetworkDropError(new TypeError('Failed to fetch'));
const ANY_READ = ['bars', 'search', 'java'];
const BAND_LIST = bandListKey('setlists');

function delayAfter(
  error: unknown,
  { errorUpdateCount = 1, queryKey = ANY_READ, isMemberPresent = true } = {},
) {
  return selectNetworkRetryDelay({ queryKey, state: { error, errorUpdateCount } }, isMemberPresent);
}

function refusal(status: number): ApiError {
  return new ApiError(status, `setlists ${String(status)}`, null);
}

// @FollowsBlueprint test-pure-unit
describe('selectNetworkRetryDelay', () => {
  it('reads again after a network drop, later at each failure', () => {
    const delays = [1, 2, 3, 20].map((errorUpdateCount) => delayAfter(DROP, { errorUpdateCount }));
    expect(delays).toEqual([1_000, 2_000, 4_000, 30_000]);
  });

  it('leaves alone a read that succeeded or that the server refused', () => {
    expect(delayAfter(null, { errorUpdateCount: 0 })).toBe(false);
    expect(delayAfter(new Error('tasks 404'))).toBe(false);
  });

  it.each([
    [503, 1_000],
    [429, 1_000],
    [404, false],
  ])('reads a list of the band again after a %i: %s', (status, delay) => {
    expect(delayAfter(refusal(status), { queryKey: [...BAND_LIST] })).toBe(delay);
  });

  it('leaves alone another read the server could not answer', () => {
    expect(delayAfter(refusal(503))).toBe(false);
  });

  it('stops while nobody is in front of the page', () => {
    expect(delayAfter(DROP, { isMemberPresent: false })).toBe(false);
  });
});

function readOf(status: string, error: unknown, isStale: boolean) {
  return {
    queryKey: ANY_READ,
    state: { status, error, errorUpdateCount: 0 },
    isStale: () => isStale,
  };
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
