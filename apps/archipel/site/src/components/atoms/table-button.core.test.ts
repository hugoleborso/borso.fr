import { describe, expect, it } from 'vitest';
import { isPressHeld } from './table-button.core';

// @FollowsBlueprint test-pure-unit
describe('isPressHeld', () => {
  it('holds the press while the button is disabled or busy', () => {
    expect(isPressHeld(false, false)).toBe(false);
    expect(isPressHeld(true, false)).toBe(true);
    expect(isPressHeld(false, true)).toBe(true);
  });
});
