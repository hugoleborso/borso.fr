import { describe, expect, it } from 'vitest';
import {
  decideSeaMode,
  isFrameDue,
  isLandNew,
  isSeaAnimated,
  pickWaveMoment,
} from './sea-mode.core';

const SCREEN_RATES = [60, 90, 120] as const;
const SECOND = 1000;
const QUIET = { isPageHidden: false, isStale: false, sinceLastFrame: 0 };

function countFramesInASecond(screenRate: number): number {
  let paintedAt = 0;
  let frames = 0;
  for (let refresh = 1; refresh <= screenRate; refresh += 1) {
    const now = (refresh * SECOND) / screenRate;
    const isDue = isFrameDue({ ...QUIET, mode: 'live', sinceLastFrame: now - paintedAt });
    if (isDue) {
      frames += 1;
      paintedAt = now;
    }
  }
  return frames;
}

// @FollowsBlueprint test-pure-unit
describe('decideSeaMode', () => {
  it.each([
    ['live', { canDraw: true, wantsLessMotion: false }],
    ['still', { canDraw: true, wantsLessMotion: true }],
    ['gradient', { canDraw: false, wantsLessMotion: false }],
    ['gradient', { canDraw: false, wantsLessMotion: true }],
  ] as const)('is %s for %o', (mode, means) => {
    expect(decideSeaMode(means)).toBe(mode);
  });
});

describe('isSeaAnimated', () => {
  it('keeps the loop for a live sea on a page that is shown, and for nothing else', () => {
    expect(isSeaAnimated({ mode: 'live', isPageHidden: false })).toBe(true);
    expect(isSeaAnimated({ mode: 'live', isPageHidden: true })).toBe(false);
    expect(isSeaAnimated({ mode: 'still', isPageHidden: false })).toBe(false);
    expect(isSeaAnimated({ mode: 'gradient', isPageHidden: false })).toBe(false);
  });
});

describe('isFrameDue', () => {
  it.each(SCREEN_RATES)('draws 30 frames a second on a screen of %i Hz', (screenRate) => {
    expect(countFramesInASecond(screenRate)).toBe(30);
  });

  it('waits 32 milliseconds between two frames, so a screen of 60 Hz keeps every other one', () => {
    expect(isFrameDue({ ...QUIET, mode: 'live', sinceLastFrame: 31.9 })).toBe(false);
    expect(isFrameDue({ ...QUIET, mode: 'live', sinceLastFrame: 32 })).toBe(true);
  });

  it('draws at once when the shore moved, live or still', () => {
    expect(isFrameDue({ ...QUIET, mode: 'live', isStale: true })).toBe(true);
    expect(isFrameDue({ ...QUIET, mode: 'still', isStale: true })).toBe(true);
  });

  it('draws one frame and no more under reduced motion', () => {
    expect(isFrameDue({ ...QUIET, mode: 'still', sinceLastFrame: SECOND })).toBe(false);
  });

  it('draws nothing while the page is hidden, nor over the gradient', () => {
    const late = { isStale: true, sinceLastFrame: SECOND };
    expect(isFrameDue({ ...late, mode: 'live', isPageHidden: true })).toBe(false);
    expect(isFrameDue({ ...late, mode: 'gradient', isPageHidden: false })).toBe(false);
  });
});

describe('isLandNew', () => {
  it('knows the land it baked by its identity, and any land before the first', () => {
    const land = [{ x: 0, y: 0 }];
    expect(isLandNew(land, land)).toBe(false);
    expect(isLandNew(land, [...land])).toBe(true);
    expect(isLandNew(land, null)).toBe(true);
  });
});

describe('pickWaveMoment', () => {
  it('goes round one wave every ten seconds', () => {
    expect([0, 2500, 12_500].map((now) => pickWaveMoment('live', now))).toEqual([0, 0.25, 0.25]);
  });

  it('keeps a still sea at one moment, so a redraw never moves its waves', () => {
    expect(pickWaveMoment('still', 2500)).toBe(0);
  });
});
