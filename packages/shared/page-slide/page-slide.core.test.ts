import { describe, expect, it } from 'vitest';
import { describeTranslation, readPageSlide, readSlideStillHeld } from './page-slide.core';

// @FollowsBlueprint test-pure-unit
describe('readPageSlide', () => {
  it.each([
    ['Sentry 01d35a63', { offsetTop: 79, height: 430, scale: 1 }, 682, 79],
    ['the furthest slide under 430 px', { offsetTop: 252, height: 430, scale: 1 }, 682, 252],
    ['Sentry f382d355, a negative height', { offsetTop: 186, height: -136, scale: 1 }, 802, 186],
    ['a whole screen', { offsetTop: 0, height: 682, scale: 1 }, 682, 0],
    ['a bounce past the top', { offsetTop: -64, height: 682, scale: 1 }, 682, 0],
    ['a bounce past the bottom', { offsetTop: 38, height: 682, scale: 1 }, 682, 0],
    ['an area taller than the page', { offsetTop: 12, height: 873, scale: 1 }, 682, 0],
    ['a pinch zoom', { offsetTop: 120, height: 341, scale: 2 }, 682, 0],
  ])('reads %s', (_state, area, layoutHeight, slide) => {
    expect(readPageSlide(area, layoutHeight)).toBe(slide);
  });
});

describe('readSlideStillHeld', () => {
  it.each([
    ['iOS 26.2, keyboard open', 62, [-62, 62, 62, -62], 62],
    ['iOS 26.2, keyboard closing', 62, [-62, 62, 62, 0], 0],
    ['fixed elements only half given back', 62, [-62, 62, 62, -31], 62],
    ['iOS 26.2, scrolled, keyboard open', 86.33, [-86, 86.33, 86.33, -86], 86.33],
    ['iOS 26.2, scrolled, keyboard closing', 86.33, [-86, 86.33, 86.33, 0], 0],
    ['iOS 26.2, back from another app', 13.656, [-76, 75.656, 13.656, -14], 13.656],
    ['the same, keyboard closing', 13.656, [-76, 75.656, 13.656, 0], 0],
    ['Chromium, which measures from the layout', 79, [-300, 379, 79, 0], 79],
  ] as const)(
    'reads %s',
    (_state, announced, [documentTop, pageTop, offsetTop, fixedTop], held) => {
      const tops = { documentTop, pageTop, offsetTop, fixedTop };
      expect(readSlideStillHeld(announced, tops)).toBe(held);
    },
  );
});

describe('describeTranslation', () => {
  it('moves nothing for no slide, and down by the slide otherwise', () => {
    expect(describeTranslation(0)).toBe('');
    expect(describeTranslation(79)).toBe('0 79px');
  });
});
