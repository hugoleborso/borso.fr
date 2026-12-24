import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import {
  boardToViewport,
  clientToBoard,
  computeFit,
  MINIMUM_TAP_TARGET_PIXELS,
  measureTapReach,
  pickNearest,
  pickTappedTarget,
} from './board-viewport.core';

const BOUNDS = { left: -1, top: -2, width: 4, height: 2 };

// @FollowsBlueprint test-pure-unit
describe('computeFit', () => {
  it('scales the board to the narrower side and centres it on the other', () => {
    expect(computeFit(BOUNDS, { left: 0, top: 0, width: 400, height: 400 })).toEqual({
      pixelsPerUnit: 100,
      offsetX: 0,
      offsetY: 100,
    });
    expect(computeFit(BOUNDS, { left: 0, top: 0, width: 800, height: 100 })).toEqual({
      pixelsPerUnit: 50,
      offsetX: 300,
      offsetY: 0,
    });
  });
});

describe('clientToBoard', () => {
  it('turns a tap in the page into a point on the board', () => {
    const viewport = { left: 10, top: 20, width: 400, height: 400 };
    expect(clientToBoard({ x: 10, y: 120 }, BOUNDS, viewport)).toEqual({ x: -1, y: -2 });
    expect(clientToBoard({ x: 210, y: 220 }, BOUNDS, viewport)).toEqual({ x: 1, y: -1 });
    const wide = { left: 10, top: 20, width: 400, height: 100 };
    expect(clientToBoard({ x: 110, y: 20 }, BOUNDS, wide)).toEqual({ x: -1, y: -2 });
  });
});

describe('boardToViewport', () => {
  it('undoes clientToBoard, measured from the corner of the board', () => {
    const viewport = { left: 10, top: 20, width: 400, height: 400 };
    expect(boardToViewport({ x: 1, y: -1 }, BOUNDS, viewport)).toEqual({ x: 200, y: 200 });
    expect(boardToViewport({ x: -1, y: -2 }, BOUNDS, viewport)).toEqual({ x: 0, y: 100 });
  });
});

describe('measureTapReach', () => {
  it('reaches half a minimum tap target on a small board, whichever way the finger is off, and a corner spacing on a large one', () => {
    expect(measureTapReach(10)).toBeCloseTo(MINIMUM_TAP_TARGET_PIXELS / 2 / 10 / SEEN_DEPTH, 9);
    expect(measureTapReach(1000)).toBe(HEX_RADIUS);
    expect(measureTapReach(1000, 0)).toBeCloseTo(
      MINIMUM_TAP_TARGET_PIXELS / 2 / 1000 / SEEN_DEPTH,
      9,
    );
  });
});

describe('pickNearest', () => {
  const candidates = [
    { name: 'near', at: { x: 1, y: 0 } },
    { name: 'far', at: { x: 3, y: 0 } },
  ];

  it('picks the nearest candidate within reach', () => {
    expect(pickNearest({ x: 0, y: 0 }, candidates, (entry) => entry.at, 2)?.name).toBe('near');
    expect(pickNearest({ x: 2.9, y: 0 }, candidates, (entry) => entry.at, 2)?.name).toBe('far');
  });

  it('picks a candidate that sits exactly at the edge of the reach', () => {
    expect(pickNearest({ x: 3, y: 2 }, candidates, (entry) => entry.at, 2)?.name).toBe('far');
  });

  it('picks nothing when every candidate is out of reach', () => {
    expect(pickNearest({ x: -5, y: 0 }, candidates, (entry) => entry.at, 2)).toBeNull();
  });
});

describe('pickTappedTarget', () => {
  it('finds the target under a tap in page pixels', () => {
    const viewport = { left: 0, top: 0, width: 400, height: 200 };
    const targets = [{ at: { x: 1, y: -1 } }, { at: { x: -1, y: -2 } }];
    expect(pickTappedTarget({ x: 205, y: 100 }, viewport, BOUNDS, targets)).toBe(targets[0]);
    expect(pickTappedTarget({ x: 120, y: 30 }, viewport, BOUNDS, targets)).toBeNull();
  });

  it('measures how near a target is on the tilted ground, not on the screen', () => {
    const viewport = { left: 0, top: 0, width: 400, height: 200 };
    const [across, away] = [{ at: { x: 1.45, y: -1 } }, { at: { x: 1, y: -1.4 } }];
    expect(pickTappedTarget({ x: 200, y: 100 }, viewport, BOUNDS, [across, away])).toBe(across);
  });
});
