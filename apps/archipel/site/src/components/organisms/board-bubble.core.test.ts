import { describe, expect, it } from 'vitest';
import { BUBBLE_PIXELS, placeBubble } from './board-bubble.core';

const VISIBLE = { left: 0, top: 0, width: 4, height: 4 };
const PHONE = { left: 0, top: 0, width: 400, height: 400 };

function heightOn(width: number): number {
  return placeBubble({ x: 2, y: 2 }, 2, VISIBLE, { ...PHONE, width }).height;
}

// @FollowsBlueprint test-pure-unit
describe('placeBubble', () => {
  it('sits centred above the spot, clear of it', () => {
    expect(placeBubble({ x: 2, y: 2 }, 2, VISIBLE, PHONE)).toEqual({
      left: 144,
      top: 114,
      width: 112,
      height: 60,
    });
  });

  it('drops under a spot with no room above', () => {
    const box = placeBubble({ x: 2, y: 0.5 }, 1, VISIBLE, PHONE);
    expect(box.top).toBe(50 + BUBBLE_PIXELS.clearance);
  });

  it('wraps its buttons on a board too narrow for one row', () => {
    const narrow = { left: 0, top: 0, width: 140, height: 400 };
    const visible = { left: 0, top: 0, width: 1.4, height: 4 };
    expect(placeBubble({ x: 0.7, y: 3 }, 3, visible, narrow)).toMatchObject({
      width: 112,
      height: 112,
    });
    const tiny = { ...narrow, width: 50 };
    expect(placeBubble({ x: 0.7, y: 3 }, 2, visible, tiny)).toMatchObject({
      width: 60,
      height: 112,
    });
  });

  it('wraps its buttons only once a row no longer fits between the margins', () => {
    const { button, gap, padding, margin } = BUBBLE_PIXELS;
    const least = 2 * (button + padding + margin) + gap;
    expect([heightOn(least), heightOn(least - 1)]).toEqual([60, 112]);
  });

  it('stays above a spot that leaves it exactly the margin', () => {
    const box = placeBubble({ x: 2, y: 0.92 }, 1, VISIBLE, PHONE);
    expect(box.top).toBe(BUBBLE_PIXELS.margin);
  });

  it.each([
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 0, y: 4 },
    { x: 4, y: 4 },
    { x: -3, y: 9 },
  ])('stays whole inside the board for a spot at $x, $y', (spot) => {
    const box = placeBubble(spot, 4, VISIBLE, PHONE);
    const { margin } = BUBBLE_PIXELS;
    expect(box.left).toBeGreaterThanOrEqual(margin);
    expect(box.top).toBeGreaterThanOrEqual(margin);
    expect(box.left + box.width).toBeLessThanOrEqual(PHONE.width - margin);
    expect(box.top + box.height).toBeLessThanOrEqual(PHONE.height - margin);
  });
});
