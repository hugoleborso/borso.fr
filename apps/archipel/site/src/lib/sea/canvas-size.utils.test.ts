import { expect, it } from 'vitest';
import { isSameSize } from './canvas-size.utils';

const SCREEN = { width: 375, height: 812 };

// @FollowsBlueprint test-pure-unit
it('compares both sides of a canvas', () => {
  expect(isSameSize(SCREEN, { ...SCREEN })).toBe(true);
  expect(isSameSize(SCREEN, { ...SCREEN, width: 376 })).toBe(false);
  expect(isSameSize(SCREEN, { ...SCREEN, height: 811 })).toBe(false);
});
