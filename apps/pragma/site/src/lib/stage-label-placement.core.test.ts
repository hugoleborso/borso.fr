import { describe, expect, it } from 'vitest';
import {
  type LabelCandidate,
  placeLabels,
  selectLabelFrame,
  toFramePoint,
} from './stage-label-placement.core';

const FRAME = { left: 0, top: 0, right: 200, bottom: 100 };
const LABEL: LabelCandidate = {
  isPinned: false,
  isInFront: true,
  x: 100,
  y: 50,
  width: 40,
  height: 10,
};
const BOX = { left: 80, top: 31, right: 120, bottom: 41 };

describe('selectLabelFrame', () => {
  it('keeps clear of the edges, and of the notch on any side', () => {
    const size = { width: 400, height: 300 };
    const noInset = { left: 0, top: 0, right: 0, bottom: 0 };
    expect(selectLabelFrame(size, noInset)).toEqual({ left: 2, top: 6, right: 398, bottom: 294 });
    expect(selectLabelFrame(size, { left: 10, top: 20, right: 30, bottom: 40 })).toEqual({
      left: 12,
      top: 26,
      right: 368,
      bottom: 254,
    });
  });
});

describe('toFramePoint', () => {
  const size = { width: 400, height: 300 };

  it('turns a projected point into pixels, downwards', () => {
    expect(toFramePoint({ x: 0.5, y: 0.5, z: 1 }, size)).toEqual({
      isInFront: true,
      x: 300,
      y: 75,
    });
  });

  it('puts behind the eye what is past the far plane, or unknown', () => {
    expect(toFramePoint({ x: 0, y: 0, z: 1.01 }, size).isInFront).toBe(false);
    expect(toFramePoint(null, size)).toEqual({ isInFront: false, x: 200, y: 150 });
  });
});

describe('placeLabels', () => {
  it('centres a label above its object', () => {
    expect(placeLabels([LABEL], FRAME, [])).toEqual([BOX]);
  });

  it('hides what is behind the eye, pinned or not', () => {
    const behind = { ...LABEL, isInFront: false };
    expect(placeLabels([behind, { ...behind, isPinned: true }, LABEL], FRAME, [])).toEqual([
      null,
      null,
      BOX,
    ]);
  });

  it('gives a disputed place to the first label', () => {
    expect(placeLabels([LABEL, { ...LABEL, x: 110 }], FRAME, [])).toEqual([BOX, null]);
  });

  it.each([
    ['right', { x: 142.9 }, { x: 143 }],
    ['left', { x: 57.1 }, { x: 57 }],
    ['below', { y: 62.9 }, { y: 63 }],
    ['above', { y: 37.1 }, { y: 37 }],
  ])('keeps a gap on the %s', (_side, tooClose, farEnough) => {
    expect(placeLabels([LABEL, { ...LABEL, ...tooClose }], FRAME, [])[1]).toBeNull();
    expect(placeLabels([LABEL, { ...LABEL, ...farEnough }], FRAME, [])[1]).not.toBeNull();
  });

  it('keeps a pinned label over another one', () => {
    const low = { ...LABEL, y: 80 };
    const lowBox = { ...BOX, top: 61, bottom: 71 };
    expect(placeLabels([low, { ...low, isPinned: true }], FRAME, [])).toEqual([lowBox, lowBox]);
  });

  it.each([
    ['left', { x: 5 }, { left: 0, right: 40 }],
    ['right', { x: 195 }, { left: 160, right: 200 }],
    ['top', { y: 2 }, { top: 0, bottom: 10 }],
    ['bottom', { y: 150 }, { top: 90, bottom: 100 }],
  ])('brings a pinned label whole inside the %s edge', (_edge, moved, edge) => {
    const pinned = { ...LABEL, ...moved, isPinned: true };
    expect(placeLabels([pinned], FRAME, [])).toEqual([{ ...BOX, ...edge }]);
  });

  it('draws no name under a button, but the pinned one beside it', () => {
    const button = { left: 70, top: 30, right: 130, bottom: 44 };
    expect(placeLabels([LABEL], FRAME, [button])).toEqual([null]);
    expect(placeLabels([{ ...LABEL, isPinned: true }], FRAME, [button])).toEqual([
      { ...BOX, top: 16, bottom: 26 },
    ]);
    expect(placeLabels([{ ...LABEL, y: 58, isPinned: true }], FRAME, [button])).toEqual([
      { ...BOX, top: 48, bottom: 58 },
    ]);
  });

  it('moves a pinned label past every button, never out of the frame', () => {
    const upper = { left: 0, top: 4, right: 200, bottom: 30 };
    const lower = { left: 0, top: 33, right: 200, bottom: 60 };
    expect(placeLabels([{ ...LABEL, isPinned: true }], FRAME, [upper, lower])).toEqual([
      { ...BOX, top: 64, bottom: 74 },
    ]);
  });

  it('draws no pinned label under the buttons of a stage they fill, and gives its place to no one', () => {
    const upper = { left: 0, top: 0, right: 200, bottom: 42 };
    const lower = { left: 0, top: 58, right: 200, bottom: 100 };
    const pinned = { ...LABEL, isPinned: true };
    const lowName = { ...LABEL, height: 4, y: 61 };
    expect(placeLabels([pinned, lowName], FRAME, [upper, lower])).toEqual([
      null,
      { ...BOX, top: 48, bottom: 52 },
    ]);
  });

  it.each([
    ['left', { x: 20 }, { x: 19 }],
    ['right', { x: 180 }, { x: 181 }],
    ['top', { y: 19 }, { y: 18 }],
    ['bottom', { y: 109 }, { y: 110 }],
  ])('drops a label cut by the %s edge', (_edge, inside, outside) => {
    expect(placeLabels([{ ...LABEL, ...inside }], FRAME, [])[0]).not.toBeNull();
    expect(placeLabels([{ ...LABEL, ...outside }], FRAME, [])).toEqual([null]);
  });
});
