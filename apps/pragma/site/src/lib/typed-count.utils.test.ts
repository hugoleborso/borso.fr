import { describe, expect, it } from 'vitest';
import { limitTypedCount } from './typed-count.utils';

// @FollowsBlueprint test-pure-unit
describe('limitTypedCount', () => {
  it.each([
    ['101', '100'],
    ['100', '100'],
    ['0100', '0100'],
    ['099', '099'],
    ['', ''],
  ])('keeps "%s" typed under a maximum of 100 as "%s"', (typed, kept) => {
    expect(limitTypedCount(typed, 100)).toBe(kept);
  });
});
