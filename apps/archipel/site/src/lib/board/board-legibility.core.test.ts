import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from './board-geometry.core';
import {
  measureNumeralFont,
  measurePortScale,
  measureSmallestFont,
  measureTokenRadius,
  SMALLEST_TEXT_PIXELS,
} from './board-legibility.core';
import { MARK } from './board-proportions.utils';
import { SEEN_DEPTH } from './board-tilt.utils';

const PRECISION = 9;
const DRAWN_RADIUS = HEX_RADIUS * MARK.token.radius;
const { smallest, widestFont } = MARK.port;

// @FollowsBlueprint test-pure-unit
describe('the smallest text of the board', () => {
  it('is twelve pixels at any scale', () => {
    expect(SMALLEST_TEXT_PIXELS).toBe(12);
    expect(measureSmallestFont(48)).toBe(0.25);
  });

  it('is written larger on the ground, which the tilt of the board shortens', () => {
    expect(measureNumeralFont(0.25) * SEEN_DEPTH).toBeCloseTo(0.25, PRECISION);
  });

  it('leaves tokens and ships as drawn while their text is large enough', () => {
    expect(measureTokenRadius(0)).toBe(DRAWN_RADIUS);
    expect(measureTokenRadius(DRAWN_RADIUS * MARK.token.widestNumeral * SEEN_DEPTH)).toBeCloseTo(
      DRAWN_RADIUS,
      PRECISION,
    );
    expect(measurePortScale(0)).toBe(smallest);
    expect(measurePortScale(HEX_RADIUS * widestFont * smallest)).toBeCloseTo(smallest, PRECISION);
  });

  it('grows the token until it nears the corners of its tile, and the ship with its rate', () => {
    expect(measureTokenRadius(0.3)).toBeCloseTo(
      0.3 / SEEN_DEPTH / MARK.token.widestNumeral,
      PRECISION,
    );
    expect(measureTokenRadius(9)).toBe(0.36);
    expect(measurePortScale(HEX_RADIUS * widestFont * 2)).toBeCloseTo(2, PRECISION);
  });
});
