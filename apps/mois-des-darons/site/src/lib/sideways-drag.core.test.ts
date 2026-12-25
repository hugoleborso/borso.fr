import { describe, expect, it } from 'vitest';
import { followDrag } from './sideways-drag.core';

const PRESS = { spot: { clientX: 100, clientY: 100 }, isDragging: false };
const DRAGGING = { ...PRESS, isDragging: true };

// @FollowsBlueprint test-pure-unit
describe('followDrag', () => {
  it('leaves a finger that barely moves to the tap', () => {
    const spot = { clientX: 106, clientY: 100 };
    expect(followDrag(PRESS, spot)).toEqual({ press: PRESS, movedBy: 0 });
  });

  it('starts once the finger goes sideways, either way', () => {
    const right = { clientX: 107, clientY: 104 };
    expect(followDrag(PRESS, right)).toEqual({
      press: { spot: right, isDragging: true },
      movedBy: 7,
    });
    expect(followDrag(PRESS, { clientX: 80, clientY: 110 }).movedBy).toBe(-20);
  });

  it('gives up a finger that goes down or up', () => {
    expect(followDrag(PRESS, { clientX: 105, clientY: 120 })).toEqual({ press: null, movedBy: 0 });
    expect(followDrag(PRESS, { clientX: 105, clientY: 80 })).toEqual({ press: null, movedBy: 0 });
    expect(followDrag(PRESS, { clientX: 110, clientY: 110 }).press).toBeNull();
  });

  it('follows every step of a drag under way, up and down included', () => {
    const spot = { clientX: 98, clientY: 160 };
    expect(followDrag(DRAGGING, spot)).toEqual({ press: { spot, isDragging: true }, movedBy: -2 });
  });
});
