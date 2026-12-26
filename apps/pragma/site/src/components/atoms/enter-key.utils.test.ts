import { describe, expect, it, vi } from 'vitest';
import { keepEnterFromSubmitting } from './enter-key.utils';

// @FollowsBlueprint test-pure-unit
describe('keepEnterFromSubmitting', () => {
  it.each([
    ['Enter', 1],
    ['a', 0],
  ])('on %s, stops the browser %i time', (key, times) => {
    const preventDefault = vi.fn();
    keepEnterFromSubmitting({ key, preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(times);
  });
});
