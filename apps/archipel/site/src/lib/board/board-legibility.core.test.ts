import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from './board-geometry.core';
import {
  measureSmallestFont,
  measureTagScale,
  measureTokenRadius,
  SMALLEST_TEXT_PIXELS,
} from './board-legibility.core';
import { MARK } from './board-proportions.utils';

const PRECISION = 9;
const DRAWN_RADIUS = HEX_RADIUS * MARK.token.radius;

// @FollowsBlueprint test-pure-unit
describe('the smallest text of the board', () => {
  it('is twelve pixels at any scale', () => {
    expect(SMALLEST_TEXT_PIXELS).toBe(12);
    expect(measureSmallestFont(48)).toBe(0.25);
  });

  it('leaves tokens and tags as drawn while their text is large enough', () => {
    expect(measureTokenRadius(0)).toBe(DRAWN_RADIUS);
    expect(measureTokenRadius(DRAWN_RADIUS * MARK.token.wideFont)).toBeCloseTo(
      DRAWN_RADIUS,
      PRECISION,
    );
    expect(measureTagScale(0)).toBe(1);
    expect(measureTagScale(HEX_RADIUS * MARK.port.tagFont)).toBe(1);
  });

  it('grows the token until it nears the corners of its tile, and the tag with its text', () => {
    expect(measureTokenRadius(0.3)).toBeCloseTo(0.3 / MARK.token.wideFont, PRECISION);
    expect(measureTokenRadius(9)).toBe(0.36);
    expect(measureTagScale(HEX_RADIUS * MARK.port.tagFont * 2)).toBeCloseTo(2, PRECISION);
  });
});
