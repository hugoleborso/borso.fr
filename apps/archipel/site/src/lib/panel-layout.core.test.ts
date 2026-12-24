import { describe, expect, it } from 'vitest';
import { selectPanelsPerRow } from './panel-layout.core';

// @FollowsBlueprint test-pure-unit
describe('selectPanelsPerRow', () => {
  it('shows a spectator a square of four panels and three per row otherwise', () => {
    expect(selectPanelsPerRow(4, true)).toBe(2);
    expect(selectPanelsPerRow(4, false)).toBe(3);
    expect(selectPanelsPerRow(5, true)).toBe(3);
  });
});
