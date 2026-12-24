import { describe, expect, it } from 'vitest';
import { SCREEN_SIZES } from './screen-sizes.core';

// @FollowsBlueprint test-pure-unit
describe('SCREEN_SIZES', () => {
  it('names the phone and the desktop the product invariants name', () => {
    expect(SCREEN_SIZES).toEqual([
      { width: 375, height: 667 },
      { width: 1280, height: 720 },
    ]);
  });
});
