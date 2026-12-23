import { describe, expect, it } from 'vitest';
import { selectNameScale } from './name-fit.core';

// @FollowsBlueprint test-pure-unit
describe('selectNameScale', () => {
  it('keeps the size of a name that fits', () => {
    expect(selectNameScale(100, 100)).toBe(1);
  });

  it('shrinks a wider name to a pixel under its room', () => {
    expect(selectNameScale(100, 110)).toBe(0.9);
  });

  it('never goes under three fifths, where a name stops being readable', () => {
    expect(selectNameScale(100, 400)).toBe(0.6);
  });
});
