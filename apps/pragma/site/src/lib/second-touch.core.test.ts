import { describe, expect, it } from 'vitest';
import { isPastSecondTouch, isRestOfAbsorbedPress } from './second-touch.core';

// @FollowsBlueprint test-pure-unit
describe('isPastSecondTouch', () => {
  it('holds from half a second after the screen was left', () => {
    expect(isPastSecondTouch(1_499, 1_000)).toBe(false);
    expect(isPastSecondTouch(1_500, 1_000)).toBe(true);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isRestOfAbsorbedPress', () => {
  it('holds for what follows an absorbed press, a key press apart', () => {
    expect(isRestOfAbsorbedPress({ type: 'click', detail: 1 }, true)).toBe(true);
    expect(isRestOfAbsorbedPress({ type: 'mouseup', detail: 0 }, true)).toBe(true);
    expect(isRestOfAbsorbedPress({ type: 'click', detail: 0 }, true)).toBe(false);
    expect(isRestOfAbsorbedPress({ type: 'click', detail: 1 }, false)).toBe(false);
  });
});
