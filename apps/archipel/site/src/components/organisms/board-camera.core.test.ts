import { describe, expect, it } from 'vitest';
import {
  applyGestureStep,
  clampCamera,
  CORNER_KEEP_OUT_PIXELS,
  EMPTY_GESTURE,
  frameLegibly,
  frameWholeBoard,
  LEGIBLE_PIXELS_PER_UNIT,
  MAXIMUM_ZOOM,
  measureCornerKeepOut,
  measureSlack,
  OVERLAY_REACH_PIXELS,
  movePointer,
  panByPixels,
  pressPointer,
  readVisibleBox,
  readWheelFactor,
  releasePointer,
  settleCamera,
  zoomAround,
} from './board-camera.core';

const BOUNDS = { left: 0, top: 0, width: 4, height: 2 };
const VIEWPORT = { left: 0, top: 0, width: 400, height: 200 };
const PRECISION = 9;

// @FollowsBlueprint test-pure-unit
describe('the camera', () => {
  it('starts on the whole board', () => {
    const camera = frameWholeBoard(BOUNDS);
    expect(camera).toEqual({ zoom: 1, centre: { x: 2, y: 1 } });
    expect(readVisibleBox(camera, BOUNDS)).toEqual(BOUNDS);
  });

  it('keeps the zoom between the whole board and its closest view, and the view on the board', () => {
    expect(clampCamera({ zoom: 0.5, centre: { x: 9, y: 9 } }, BOUNDS)).toEqual({
      zoom: 1,
      centre: { x: 2, y: 1 },
    });
    const close = clampCamera({ zoom: 10, centre: { x: 0, y: 0 } }, BOUNDS);
    expect(close.zoom).toBe(MAXIMUM_ZOOM);
    expect(readVisibleBox(close, BOUNDS).left).toBeCloseTo(0, PRECISION);
    expect(readVisibleBox(close, BOUNDS).top).toBeCloseTo(0, PRECISION);
  });

  it('zooms around a point that stays where it was', () => {
    const zoomed = zoomAround(frameWholeBoard(BOUNDS), BOUNDS, VIEWPORT, {
      focus: { x: 1, y: 1 },
      factor: 2,
    });
    const box = readVisibleBox(zoomed, BOUNDS);
    expect(zoomed.zoom).toBe(2);
    expect((1 - box.left) / box.width).toBeCloseTo(0.25, PRECISION);
    const low = readVisibleBox(
      zoomAround(frameWholeBoard(BOUNDS), BOUNDS, VIEWPORT, { focus: { x: 2, y: 1.5 }, factor: 2 }),
      BOUNDS,
    );
    expect((1.5 - low.top) / low.height).toBeCloseTo(0.75, PRECISION);
  });

  it('pans by the pixels a finger moved, at the current zoom', () => {
    const zoomed = { zoom: 2, centre: { x: 2, y: 1 } };
    const panned = panByPixels(zoomed, BOUNDS, VIEWPORT, { x: 100, y: 0 });
    expect(panned.centre.x).toBeCloseTo(1.5, PRECISION);
    const lowered = panByPixels(zoomed, BOUNDS, VIEWPORT, { x: 0, y: 50 });
    expect(lowered.centre.y).toBeCloseTo(0.75, PRECISION);
    const whole = panByPixels(frameWholeBoard(BOUNDS), BOUNDS, VIEWPORT, { x: 100, y: 0 });
    expect(whole.centre.x).toBeCloseTo(2 - OVERLAY_REACH_PIXELS / 100, PRECISION);
  });

  it('lets the board slide by the reach of the corner buttons, so what they cover can be dragged out', () => {
    expect(measureSlack(1, BOUNDS, VIEWPORT)).toBeCloseTo(OVERLAY_REACH_PIXELS / 100, PRECISION);
    expect(measureSlack(2, BOUNDS, VIEWPORT)).toBeCloseTo(OVERLAY_REACH_PIXELS / 200, PRECISION);
    expect(clampCamera({ zoom: 1, centre: { x: 9, y: -9 } }, BOUNDS, 0.5)).toEqual({
      zoom: 1,
      centre: { x: 2.5, y: 0.5 },
    });
  });

  it('opens close enough to read the tile numbers, on the land, and never closer than its closest view', () => {
    const small = { left: 0, top: 0, width: 400, height: 200 };
    const legible = frameLegibly(BOUNDS, { x: 2, y: 1 }, { ...small, width: 80, height: 40 });
    expect(legible.zoom).toBeCloseTo(LEGIBLE_PIXELS_PER_UNIT / 20, PRECISION);
    expect(legible.centre).toEqual({ x: 2, y: 1 });
    expect(frameLegibly(BOUNDS, { x: 0, y: 0 }, small)).toEqual({
      zoom: 1,
      centre: { x: 2, y: 1 },
    });
    expect(frameLegibly(BOUNDS, { x: 2, y: 1 }, { ...small, width: 4, height: 2 }).zoom).toBe(
      MAXIMUM_ZOOM,
    );
  });

  it('frames the whole board until the viewport is measured, then the legible view until a gesture', () => {
    const land = { x: 1, y: 1 };
    expect(settleCamera(null, BOUNDS, land, null)).toEqual(frameWholeBoard(BOUNDS));
    const chosen = { zoom: 2, centre: { x: 1, y: 0.5 } };
    expect(settleCamera(chosen, BOUNDS, land, null)).toEqual(chosen);
    const narrow = { left: 0, top: 0, width: 80, height: 40 };
    expect(settleCamera(null, BOUNDS, land, narrow)).toEqual(
      clampCamera(
        frameLegibly(BOUNDS, land, narrow),
        BOUNDS,
        measureSlack(MAXIMUM_ZOOM, BOUNDS, narrow),
      ),
    );
    expect(settleCamera(chosen, BOUNDS, land, VIEWPORT)).toEqual(chosen);
  });

  it('turns a wheel turn into a zoom factor, closer when scrolling up', () => {
    expect(readWheelFactor(-100)).toBeGreaterThan(1);
    expect(readWheelFactor(100)).toBeLessThan(1);
    expect(readWheelFactor(0)).toBe(1);
    expect(readWheelFactor(500)).toBeCloseTo(Math.exp(-1), PRECISION);
  });
});

describe('the gesture', () => {
  it('reads a press and release that barely moved as a tap', () => {
    const pressed = pressPointer(EMPTY_GESTURE, 1, { x: 10, y: 10 });
    const moved = movePointer(pressed, 1, { x: 13, y: 14 });
    expect(moved.step).toEqual({ kind: 'pan', shift: { x: 3, y: 4 } });
    expect(releasePointer(moved.gesture, 1)).toEqual({ gesture: EMPTY_GESTURE, isTap: true });
    const edge = movePointer(pressed, 1, { x: 18, y: 10 });
    expect(releasePointer(edge.gesture, 1).isTap).toBe(true);
  });

  it('never reads two fingers that touched at once as a tap, even when neither moved', () => {
    const both = pressPointer(pressPointer(EMPTY_GESTURE, 1, { x: 0, y: 0 }), 2, { x: 30, y: 0 });
    expect(both.isMultiTouch).toBe(true);
    const lifted = releasePointer(both, 2);
    expect(lifted.isTap).toBe(false);
    expect(releasePointer(lifted.gesture, 1).isTap).toBe(false);
  });

  it('reads a drag as a pan, never a tap', () => {
    const pressed = pressPointer(EMPTY_GESTURE, 1, { x: 0, y: 0 });
    const dragged = movePointer(pressed, 1, { x: 30, y: 40 });
    expect(releasePointer(dragged.gesture, 1).isTap).toBe(false);
  });

  it('reads two fingers spreading as a pinch around their middle', () => {
    const first = pressPointer(EMPTY_GESTURE, 1, { x: 0, y: 0 });
    const both = pressPointer(first, 2, { x: 10, y: 0 });
    const spread = movePointer(both, 2, { x: 20, y: 0 });
    expect(spread.step).toEqual({ kind: 'pinch', focus: { x: 10, y: 0 }, factor: 2 });
    const lifted = releasePointer(spread.gesture, 2);
    expect(lifted.isTap).toBe(false);
    expect(lifted.gesture.pointers.size).toBe(1);
    expect(releasePointer(lifted.gesture, 1).isTap).toBe(false);
  });

  it('keeps the zoom when two fingers start on the same spot', () => {
    const first = pressPointer(EMPTY_GESTURE, 1, { x: 5, y: 5 });
    const both = pressPointer(first, 2, { x: 5, y: 5 });
    expect(movePointer(both, 2, { x: 9, y: 5 }).step).toMatchObject({ kind: 'pinch', factor: 1 });
  });

  it('ignores a pointer it never saw pressed', () => {
    expect(movePointer(EMPTY_GESTURE, 7, { x: 1, y: 1 })).toEqual({
      gesture: EMPTY_GESTURE,
      step: { kind: 'none' },
    });
    expect(releasePointer(EMPTY_GESTURE, 7)).toEqual({ gesture: EMPTY_GESTURE, isTap: false });
  });

  it('keeps the travel when a second finger joins, and starts from none after a release', () => {
    const dragged = movePointer(pressPointer(EMPTY_GESTURE, 1, { x: 0, y: 0 }), 1, { x: 50, y: 0 });
    expect(pressPointer(dragged.gesture, 2, { x: 0, y: 0 }).travel).toBe(50);
    const released = releasePointer(dragged.gesture, 1).gesture;
    expect(pressPointer(released, 3, { x: 0, y: 0 }).travel).toBe(0);
  });
});

describe('applyGestureStep', () => {
  it('leaves the camera alone, pans it, or zooms it around the fingers', () => {
    const camera = { zoom: 2, centre: { x: 2, y: 1 } };
    expect(applyGestureStep(camera, BOUNDS, VIEWPORT, { kind: 'none' })).toBe(camera);
    expect(
      applyGestureStep(camera, BOUNDS, VIEWPORT, { kind: 'pan', shift: { x: 100, y: 0 } }).centre.x,
    ).toBeCloseTo(1.5, PRECISION);
    const pinched = applyGestureStep(frameWholeBoard(BOUNDS), BOUNDS, VIEWPORT, {
      kind: 'pinch',
      focus: { x: 100, y: 100 },
      factor: 2,
    });
    expect(pinched.zoom).toBe(2);
    expect(pinched.centre.x).toBeCloseTo(1.5, PRECISION);
  });
});

describe('measureCornerKeepOut', () => {
  it('names in board units the corner of the resting view the action button covers', () => {
    const zone = measureCornerKeepOut(BOUNDS, { x: 2, y: 1 }, VIEWPORT);
    const unitsPerPixel = BOUNDS.width / VIEWPORT.width;
    const width = CORNER_KEEP_OUT_PIXELS.width * unitsPerPixel;
    const height = CORNER_KEEP_OUT_PIXELS.height * unitsPerPixel;
    expect(zone.width).toBeCloseTo(width, PRECISION);
    expect(zone.height).toBeCloseTo(height, PRECISION);
    expect(zone.centre.x).toBeCloseTo(BOUNDS.width - width / 2, PRECISION);
    expect(zone.centre.y).toBeCloseTo(BOUNDS.height - height / 2, PRECISION);
  });

  it('reaches into the blank band under a board narrower than its frame', () => {
    const tall = { ...VIEWPORT, left: 30, top: 50, height: 400 };
    const zone = measureCornerKeepOut(BOUNDS, { x: 2, y: 1 }, tall);
    const height = CORNER_KEEP_OUT_PIXELS.height / 100;
    expect(zone.centre.x).toBeCloseTo(4 - CORNER_KEEP_OUT_PIXELS.width / 100 / 2, PRECISION);
    expect(zone.centre.y).toBeCloseTo(3 - height / 2, PRECISION);
  });

  it('reaches into the blank band beside a board shorter than its frame', () => {
    const wide = { ...VIEWPORT, width: 600 };
    const zone = measureCornerKeepOut(BOUNDS, { x: 2, y: 1 }, wide);
    expect(zone.centre.x).toBeCloseTo(5 - CORNER_KEEP_OUT_PIXELS.width / 100 / 2, PRECISION);
    expect(zone.centre.y).toBeCloseTo(2 - CORNER_KEEP_OUT_PIXELS.height / 100 / 2, PRECISION);
  });

  it('follows the resting view of a board zoomed in for legibility', () => {
    const small = { left: 0, top: 0, width: 80, height: 40 };
    const zone = measureCornerKeepOut(BOUNDS, { x: 0, y: 0 }, small);
    const rest = readVisibleBox(frameLegibly(BOUNDS, { x: 0, y: 0 }, small), BOUNDS);
    const unitsPerPixel = rest.width / small.width;
    expect(zone.width).toBeCloseTo(CORNER_KEEP_OUT_PIXELS.width * unitsPerPixel, PRECISION);
    expect(zone.centre.x + zone.width / 2).toBeCloseTo(rest.left + rest.width, PRECISION);
    expect(zone.centre.y + zone.height / 2).toBeCloseTo(rest.top + rest.height, PRECISION);
  });
});
