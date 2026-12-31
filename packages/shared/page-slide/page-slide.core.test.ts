import { describe, expect, it } from 'vitest';
import { describeTranslation, readPageSlide } from './page-slide.core';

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

describe('describeTranslation', () => {
  it('moves nothing for no slide, and down by the slide otherwise', () => {
    expect(describeTranslation(0)).toBe('');
    expect(describeTranslation(79)).toBe('0 79px');
  });
});
