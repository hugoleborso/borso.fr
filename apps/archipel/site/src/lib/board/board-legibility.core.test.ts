import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from './board-geometry.core';
import {
  measurePortScale,
  measureSmallestFont,
  measureTokenFont,
  measureTokenRadius,
  SMALLEST_TEXT_PIXELS,
} from './board-legibility.core';
import { measureSignRadius } from './board-port.utils';
import { MARK } from './board-proportions.utils';

const PRECISION = 9;
const DRAWN_RADIUS = HEX_RADIUS * MARK.token.radius;
const SIZES = ['base', 'large', 'sea'] as const;

// @FollowsBlueprint test-pure-unit
describe('the smallest text of the board', () => {
  it('is twelve pixels at any scale', () => {
    expect(SMALLEST_TEXT_PIXELS).toBe(12);
    expect(measureSmallestFont(48)).toBe(0.25);
  });

  it.each(SIZES)('leaves the tokens and the signs of a %s board as drawn while it fits', (size) => {
    const radius = DRAWN_RADIUS * MARK.token.scale[size];
    expect(measureTokenRadius(size, 0)).toBeCloseTo(radius, PRECISION);
    expect(measureTokenRadius(size, radius * MARK.token.font)).toBeCloseTo(radius, PRECISION);
    expect(measurePortScale(size, 0)).toBe(MARK.port.scale[size]);
  });

  it('grows the token until it nears the corners of its tile, and the sign with its rate', () => {
    expect(measureTokenRadius('base', 0.4)).toBeCloseTo(0.4 / MARK.token.font, PRECISION);
    expect(measureTokenRadius('base', 9)).toBe(0.36);
    const wanted = measureSignRadius(2) * MARK.port.widestFont;
    expect(measurePortScale('base', wanted)).toBeCloseTo(2, PRECISION);
  });

  it('writes a number in the size of its token, and never smaller than the smallest text', () => {
    expect(measureTokenFont(0.2, 0)).toBeCloseTo(0.2 * MARK.token.font, PRECISION);
    expect(measureTokenFont(0.36, 0.6)).toBe(0.6);
  });
});
