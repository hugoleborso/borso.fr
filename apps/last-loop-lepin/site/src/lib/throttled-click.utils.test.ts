import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { pickThrottledRetryDelay, shouldRetryThrottledClick } from './throttled-click.utils';

describe('shouldRetryThrottledClick', () => {
  it('retries a throttled click up to eight times', () => {
    const throttled = new ApiError(503, null);
    expect(shouldRetryThrottledClick(0, throttled)).toBe(true);
    expect(shouldRetryThrottledClick(7, throttled)).toBe(true);
    expect(shouldRetryThrottledClick(8, throttled)).toBe(false);
  });

  it('never retries another answer or a network error', () => {
    expect(shouldRetryThrottledClick(0, new ApiError(500, null))).toBe(false);
    expect(shouldRetryThrottledClick(0, new ApiError(409, null))).toBe(false);
    expect(shouldRetryThrottledClick(0, new Error('API 503'))).toBe(false);
  });
});

describe('pickThrottledRetryDelay', () => {
  it('spreads retries between 200 ms and 1 s', () => {
    expect(pickThrottledRetryDelay(() => 0)).toBe(200);
    expect(pickThrottledRetryDelay(() => 0.5)).toBe(600);
    expect(pickThrottledRetryDelay(() => 0.9999)).toBe(999);
  });
});
