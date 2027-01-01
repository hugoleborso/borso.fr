import { describe, expect, it } from 'vitest';
import { computeRateWaitMs } from './rate-slot.utils';

// @FollowsBlueprint test-pure-unit
describe('computeRateWaitMs', () => {
  it.each([
    [0, 1_000],
    [400, 600],
    [1_000, 0],
    [5_000, 0],
  ])('%i ms after the last call, waits %i ms more', (elapsed, waitMs) => {
    const slot = { lastCallAt: 100, nowMillis: 100 + elapsed, minimumIntervalMs: 1_000 };
    expect(computeRateWaitMs(slot)).toBe(waitMs);
  });
});
