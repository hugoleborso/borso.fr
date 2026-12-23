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
  it('keeps clear of the edges and of the view buttons', () => {
    const frame = { left: 2, top: 6, right: 398, bottom: 242 };
    expect(selectLabelFrame({ width: 400, height: 300 }, 0)).toEqual(frame);
    expect(selectLabelFrame({ width: 400, height: 300 }, 59)).toEqual({ ...frame, top: 65 });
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
    expect(placeLabels([LABEL], FRAME)).toEqual([BOX]);
  });

  it('hides what is behind the eye, pinned or not', () => {
    const behind = { ...LABEL, isInFront: false };
    expect(placeLabels([behind, { ...behind, isPinned: true }, LABEL], FRAME)).toEqual([
      null,
      null,
      BOX,
    ]);
  });

  it('gives a disputed place to the first label', () => {
    expect(placeLabels([LABEL, { ...LABEL, x: 110 }], FRAME)).toEqual([BOX, null]);
  });

  it.each([
    ['right', { x: 142.9 }, { x: 143 }],
    ['left', { x: 57.1 }, { x: 57 }],
    ['below', { y: 62.9 }, { y: 63 }],
    ['above', { y: 37.1 }, { y: 37 }],
  ])('keeps a gap on the %s', (_side, tooClose, farEnough) => {
    expect(placeLabels([LABEL, { ...LABEL, ...tooClose }], FRAME)[1]).toBeNull();
    expect(placeLabels([LABEL, { ...LABEL, ...farEnough }], FRAME)[1]).not.toBeNull();
  });

  it('keeps a pinned label over another one', () => {
    const low = { ...LABEL, y: 80 };
    const lowBox = { ...BOX, top: 61, bottom: 71 };
    expect(placeLabels([low, { ...low, isPinned: true }], FRAME)).toEqual([lowBox, lowBox]);
  });

  it('lowers a pinned label the top edge would cut, under the layer buttons', () => {
    const high = { ...LABEL, y: 15, isPinned: true };
    expect(placeLabels([high], { ...FRAME, top: 6 })).toEqual([{ ...BOX, top: 56, bottom: 66 }]);
    expect(placeLabels([high], { ...FRAME, top: 65 })).toEqual([{ ...BOX, top: 115, bottom: 125 }]);
  });

  it.each([
    ['left', { x: 20 }, { x: 19 }],
    ['right', { x: 180 }, { x: 181 }],
    ['top', { y: 19 }, { y: 18 }],
    ['bottom', { y: 109 }, { y: 110 }],
  ])('drops a label cut by the %s edge', (_edge, inside, outside) => {
    expect(placeLabels([{ ...LABEL, ...inside }], FRAME)[0]).not.toBeNull();
    expect(placeLabels([{ ...LABEL, ...outside }], FRAME)).toEqual([null]);
  });
});
