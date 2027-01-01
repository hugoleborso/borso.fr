import { expect, it } from 'vitest';
import { isHigherThanItsBox } from './clipped-text.utils';

// @FollowsBlueprint test-pure-unit
it('finds a text clipped from the first pixel over its box', () => {
  expect(isHigherThanItsBox({ scrollHeight: 60, clientHeight: 60 })).toBe(false);
  expect(isHigherThanItsBox({ scrollHeight: 61, clientHeight: 60 })).toBe(true);
});
