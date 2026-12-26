import { expect, it } from 'vitest';
import { clamp } from './clamp.utils';

// @FollowsBlueprint test-pure-unit
it.each([
  ['a value inside the bounds', 5, 5],
  ['the lowest for a value under it', 1, 3],
  ['the highest for a value over it', 9, 7],
])('answers %s', (_name, value, kept) => {
  expect(clamp(value, 3, 7)).toBe(kept);
});
