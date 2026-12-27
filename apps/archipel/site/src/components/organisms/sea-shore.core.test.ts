import { describe, expect, it } from 'vitest';
import { viewSeaThrough } from './sea-shore.core';

const WHOLE = { left: -5, top: -4, width: 10, height: 8 };
const VIEWPORT = { left: 20, top: 100, width: 500, height: 480 };

// @FollowsBlueprint test-pure-unit
describe('viewSeaThrough', () => {
  it('puts the ground where the whole board shows it', () => {
    expect(viewSeaThrough(WHOLE, WHOLE, VIEWPORT)).toStrictEqual({
      left: 20 + 250,
      top: 100 + 40 + 200,
      pixelsPerUnit: 50,
      openedPixelsPerUnit: 50,
    });
  });

  it('follows the board when it is moved and zoomed, and keeps the size it opened at', () => {
    const visible = { left: -1, top: -2, width: 5, height: 4 };
    expect(viewSeaThrough(WHOLE, visible, VIEWPORT)).toStrictEqual({
      left: 20 + 100,
      top: 100 + 40 + 200,
      pixelsPerUnit: 100,
      openedPixelsPerUnit: 50,
    });
  });
});
