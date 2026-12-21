import { describe, expect, it } from 'vitest';
import {
  applyGestureStep,
  clampCamera,
  CONTROL_KEEP_OUT_PIXELS,
  EMPTY_GESTURE,
  frameLegibly,
  frameWholeBoard,
  LEGIBLE_PIXELS_PER_UNIT,
  MAXIMUM_ZOOM,
  measureControlKeepOuts,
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
      zoomAround(frameWholeBoard(BOUNDS), BOUNDS, VIEWPORT, {
        focus: { x: 2, y: 1.5 },
        factor: 2,
      }),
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
    const whole = panByPixels(frameWholeBoard(BOUNDS), BOUNDS, VIEWPORT, {
      x: 100,
      y: 0,
    });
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

  it('reads legibility off the frame width, so a sheet that shortens the frame refits the same view', () => {
    const land = { x: 1, y: 1 };
    const rest = { left: 0, top: 0, width: 200, height: 100 };
    const shrunk = { ...rest, height: 40 };
    const atRest = readVisibleBox(settleCamera(null, BOUNDS, land, rest), BOUNDS);
    expect(atRest).toStrictEqual(BOUNDS);
    expect(readVisibleBox(settleCamera(null, BOUNDS, land, shrunk), BOUNDS)).toStrictEqual(atRest);
    const narrow = { ...rest, width: 100 };
    expect(frameLegibly(BOUNDS, land, narrow).zoom).toBeCloseTo(
      LEGIBLE_PIXELS_PER_UNIT / 25,
      PRECISION,
    );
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
    expect(releasePointer(moved.gesture, 1)).toEqual({
      gesture: EMPTY_GESTURE,
      isTap: true,
    });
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
    expect(spread.step).toEqual({
      kind: 'pinch',
      focus: { x: 10, y: 0 },
      factor: 2,
    });
    const lifted = releasePointer(spread.gesture, 2);
    expect(lifted.isTap).toBe(false);
    expect(lifted.gesture.pointers.size).toBe(1);
    expect(releasePointer(lifted.gesture, 1).isTap).toBe(false);
  });

  it('keeps the zoom when two fingers start on the same spot', () => {
    const first = pressPointer(EMPTY_GESTURE, 1, { x: 5, y: 5 });
    const both = pressPointer(first, 2, { x: 5, y: 5 });
    expect(movePointer(both, 2, { x: 9, y: 5 }).step).toMatchObject({
      kind: 'pinch',
      factor: 1,
    });
  });

  it('ignores a pointer it never saw pressed', () => {
    expect(movePointer(EMPTY_GESTURE, 7, { x: 1, y: 1 })).toEqual({
      gesture: EMPTY_GESTURE,
      step: { kind: 'none' },
    });
    expect(releasePointer(EMPTY_GESTURE, 7)).toEqual({
      gesture: EMPTY_GESTURE,
      isTap: false,
    });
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
      applyGestureStep(camera, BOUNDS, VIEWPORT, {
        kind: 'pan',
        shift: { x: 100, y: 0 },
      }).centre.x,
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

function pick(zones: ReturnType<typeof measureControlKeepOuts>, index: number) {
  const zone = zones[index];
  if (zone === undefined) throw new Error(`no zone ${index}`);
  return zone;
}

describe('measureControlKeepOuts', () => {
  it('names in board units the corners of the resting view the menu, the dice and the action button cover', () => {
    const zones = measureControlKeepOuts(BOUNDS, { x: 2, y: 1 }, VIEWPORT);
    const unitsPerPixel = BOUNDS.width / VIEWPORT.width;
    const menu = pick(zones, 0);
    const dice = pick(zones, 1);
    const action = pick(zones, 2);
    expect(zones).toHaveLength(3);
    expect(menu.width).toBeCloseTo(CONTROL_KEEP_OUT_PIXELS.menu.width * unitsPerPixel, PRECISION);
    expect(menu.centre.x - menu.width / 2).toBeCloseTo(0, PRECISION);
    expect(menu.centre.y - menu.height / 2).toBeCloseTo(0, PRECISION);
    expect(dice.height).toBeCloseTo(CONTROL_KEEP_OUT_PIXELS.dice.height * unitsPerPixel, PRECISION);
    expect(dice.centre.x + dice.width / 2).toBeCloseTo(BOUNDS.width, PRECISION);
    expect(dice.centre.y - dice.height / 2).toBeCloseTo(0, PRECISION);
    const width = CONTROL_KEEP_OUT_PIXELS.action.width * unitsPerPixel;
    const height = CONTROL_KEEP_OUT_PIXELS.action.height * unitsPerPixel;
    expect(action.width).toBeCloseTo(width, PRECISION);
    expect(action.height).toBeCloseTo(height, PRECISION);
    expect(action.centre.x).toBeCloseTo(BOUNDS.width - width / 2, PRECISION);
    expect(action.centre.y).toBeCloseTo(BOUNDS.height - height / 2, PRECISION);
  });

  it('reaches into the blank band under a board narrower than its frame', () => {
    const tall = { ...VIEWPORT, left: 30, top: 50, height: 400 };
    const zones = measureControlKeepOuts(BOUNDS, { x: 2, y: 1 }, tall);
    const action = pick(zones, 2);
    const menu = pick(zones, 0);
    const height = CONTROL_KEEP_OUT_PIXELS.action.height / 100;
    expect(action.centre.x).toBeCloseTo(
      4 - CONTROL_KEEP_OUT_PIXELS.action.width / 100 / 2,
      PRECISION,
    );
    expect(action.centre.y).toBeCloseTo(3 - height / 2, PRECISION);
    expect(menu.centre.y).toBeCloseTo(
      -1 + CONTROL_KEEP_OUT_PIXELS.menu.height / 100 / 2,
      PRECISION,
    );
  });

  it('reaches into the blank band beside a board shorter than its frame', () => {
    const wide = { ...VIEWPORT, width: 600 };
    const zones = measureControlKeepOuts(BOUNDS, { x: 2, y: 1 }, wide);
    const action = pick(zones, 2);
    const menu = pick(zones, 0);
    expect(action.centre.x).toBeCloseTo(
      5 - CONTROL_KEEP_OUT_PIXELS.action.width / 100 / 2,
      PRECISION,
    );
    expect(action.centre.y).toBeCloseTo(
      2 - CONTROL_KEEP_OUT_PIXELS.action.height / 100 / 2,
      PRECISION,
    );
    expect(menu.centre.x).toBeCloseTo(-1 + CONTROL_KEEP_OUT_PIXELS.menu.width / 100 / 2, PRECISION);
  });

  it('follows the resting view of a board zoomed in for legibility', () => {
    const small = { left: 0, top: 0, width: 80, height: 40 };
    const action = pick(measureControlKeepOuts(BOUNDS, { x: 0, y: 0 }, small), 2);
    const rest = readVisibleBox(frameLegibly(BOUNDS, { x: 0, y: 0 }, small), BOUNDS);
    const unitsPerPixel = rest.width / small.width;
    expect(action.width).toBeCloseTo(
      CONTROL_KEEP_OUT_PIXELS.action.width * unitsPerPixel,
      PRECISION,
    );
    expect(action.centre.x + action.width / 2).toBeCloseTo(rest.left + rest.width, PRECISION);
    expect(action.centre.y + action.height / 2).toBeCloseTo(rest.top + rest.height, PRECISION);
  });

  it('measures a shortened frame against the same view, so the zones grow in board units', () => {
    const shrunk = { left: 0, top: 0, width: 200, height: 40 };
    const menu = pick(measureControlKeepOuts(BOUNDS, { x: 2, y: 1 }, shrunk), 0);
    expect(menu.width).toBeCloseTo(CONTROL_KEEP_OUT_PIXELS.menu.width / 20, PRECISION);
    expect(menu.centre.x - menu.width / 2).toBeCloseTo(-3, PRECISION);
  });
});
