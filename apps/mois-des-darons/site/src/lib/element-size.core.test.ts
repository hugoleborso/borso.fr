import { describe, expect, it } from 'vitest';
import { hasRoomToDraw, keepKnownSize } from './element-size.core';

const KNOWN = { width: 340, height: 90 };

// @FollowsBlueprint test-pure-unit
describe('keepKnownSize', () => {
  it('keeps the size it knows while neither side changes', () => {
    expect(keepKnownSize(KNOWN, { ...KNOWN })).toBe(KNOWN);
  });

  it.each([
    { width: 341, height: 90 },
    { width: 340, height: 91 },
  ])('takes the new size once a side changes', (measured) => {
    expect(keepKnownSize(KNOWN, measured)).toBe(measured);
    expect(keepKnownSize(null, measured)).toBe(measured);
  });
});

describe('hasRoomToDraw', () => {
  it('needs both sides', () => {
    expect(hasRoomToDraw(KNOWN)).toBe(true);
    expect(hasRoomToDraw({ width: 0, height: 90 })).toBe(false);
    expect(hasRoomToDraw({ width: 340, height: 0 })).toBe(false);
    expect(hasRoomToDraw(null)).toBe(false);
  });
});
