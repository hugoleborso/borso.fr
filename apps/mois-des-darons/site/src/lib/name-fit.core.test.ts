import { describe, expect, it } from 'vitest';
import { selectNamePixels } from './name-fit.core';

// @FollowsBlueprint test-pure-unit
describe('selectNamePixels', () => {
  it('keeps the size of a name that fits', () => {
    expect(selectNamePixels({ room: 100, nameWidth: 100, fontPixels: 20 })).toBe(20);
  });

  it('shrinks a wider name to a pixel under its room', () => {
    expect(selectNamePixels({ room: 100, nameWidth: 110, fontPixels: 20 })).toBe(18);
  });

  it('never goes under three fifths of a large name', () => {
    expect(selectNamePixels({ room: 100, nameWidth: 400, fontPixels: 20 })).toBe(12);
  });

  it('never goes under 11 pixels, where a name stops being readable', () => {
    expect(selectNamePixels({ room: 100, nameWidth: 400, fontPixels: 14 })).toBe(11);
  });
});
