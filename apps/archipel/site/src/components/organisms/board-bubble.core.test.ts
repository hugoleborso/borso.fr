import { describe, expect, it } from 'vitest';
import { BUBBLE_PIXELS, LIFTED_TILE, placeBubble } from './board-bubble.core';

const VISIBLE = { left: 0, top: 0, width: 4, height: 4 };
const PHONE = { left: 0, top: 0, width: 400, height: 400 };

function heightOn(width: number): number {
  return placeBubble({ x: 2, y: 2 }, 2, VISIBLE, { ...PHONE, width }, 'vertex').height;
}

// @FollowsBlueprint test-pure-unit
describe('placeBubble', () => {
  it('sits centred above the spot, clear of it', () => {
    expect(placeBubble({ x: 2, y: 2 }, 2, VISIBLE, PHONE, 'vertex')).toEqual({
      left: 144,
      top: 114,
      width: 112,
      height: 60,
    });
  });

  it('drops under a spot with no room above', () => {
    const box = placeBubble({ x: 2, y: 0.5 }, 1, VISIBLE, PHONE, 'vertex');
    expect(box.top).toBe(50 + BUBBLE_PIXELS.clearance);
  });

  it('wraps its buttons on a board too narrow for one row', () => {
    const narrow = { left: 0, top: 0, width: 140, height: 400 };
    const visible = { left: 0, top: 0, width: 1.4, height: 4 };
    expect(placeBubble({ x: 0.7, y: 3 }, 3, visible, narrow, 'vertex')).toMatchObject({
      width: 112,
      height: 112,
    });
    const tiny = { ...narrow, width: 50 };
    expect(placeBubble({ x: 0.7, y: 3 }, 2, visible, tiny, 'vertex')).toMatchObject({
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
    const box = placeBubble({ x: 2, y: 0.92 }, 1, VISIBLE, PHONE, 'vertex');
    expect(box.top).toBe(BUBBLE_PIXELS.margin);
  });

  it.each([
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 0, y: 4 },
    { x: 4, y: 4 },
    { x: -3, y: 9 },
  ])('stays whole inside the board for a spot at $x, $y', (spot) => {
    const box = placeBubble(spot, 4, VISIBLE, PHONE, 'vertex');
    const { margin } = BUBBLE_PIXELS;
    expect(box.left).toBeGreaterThanOrEqual(margin);
    expect(box.top).toBeGreaterThanOrEqual(margin);
    expect(box.left + box.width).toBeLessThanOrEqual(PHONE.width - margin);
    expect(box.top + box.height).toBeLessThanOrEqual(PHONE.height - margin);
  });

  it('stands clear of a lifted tile, above it, or under it with no room above', () => {
    const { margin } = BUBBLE_PIXELS;
    const above = placeBubble({ x: 2, y: 2 }, 1, VISIBLE, PHONE, 'tile');
    expect(above.top + above.height).toBeCloseTo(200 - LIFTED_TILE.up * 100 - margin);
    const below = placeBubble({ x: 2, y: 0.8 }, 1, VISIBLE, PHONE, 'tile');
    expect(below.top).toBeCloseTo(80 + LIFTED_TILE.down * 100 + margin);
    expect([above.left, below.left]).toEqual([170, 170]);
  });

  it('stands beside a tile that leaves no room above nor under it, on the side that has some', () => {
    const { margin } = BUBBLE_PIXELS;
    const low = { left: 0, top: 0, width: 400, height: 150 };
    const visible = { left: 0, top: 0, width: 4, height: 1.5 };
    const side = LIFTED_TILE.side * 100 + margin;
    const right = placeBubble({ x: 1, y: 0.75 }, 1, visible, low, 'tile');
    expect(right).toEqual({ left: 100 + side, top: 45, width: 60, height: 60 });
    const left = placeBubble({ x: 3, y: 0.75 }, 1, visible, low, 'tile');
    expect(left).toEqual({ left: 300 - side - 60, top: 45, width: 60, height: 60 });
    const least = 400 - margin - 60 - side;
    expect(placeBubble({ x: least / 100, y: 0.75 }, 1, visible, low, 'tile').left).toBeCloseTo(
      least + side,
    );
    const top = placeBubble({ x: 1, y: 0.1 }, 1, visible, low, 'tile');
    expect(top.left).toBe(70);
    const first = side + 60 + margin;
    const narrow = { left: 0, top: 0, width: first + 10, height: 150 };
    const slim = { left: 0, top: 0, width: narrow.width / 100, height: 1.5 };
    const atEdge = placeBubble({ x: first / 100, y: 0.75 }, 1, slim, narrow, 'tile');
    expect(atEdge.left).toBeCloseTo(margin);
  });

  it('stays whole inside the board over a tile wider than the room on both sides', () => {
    const low = { left: 0, top: 0, width: 150, height: 150 };
    const visible = { left: 0, top: 0, width: 1.5, height: 1.5 };
    expect(placeBubble({ x: 0.75, y: 0.75 }, 1, visible, low, 'tile')).toEqual({
      left: 45,
      top: 150 - 60 - BUBBLE_PIXELS.margin,
      width: 60,
      height: 60,
    });
  });
});
