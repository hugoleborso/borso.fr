import { HEX_RADIUS } from './board-geometry.core';
import { MARK } from './board-proportions.utils';
import { SEEN_DEPTH } from './board-tilt.utils';

export const SMALLEST_TEXT_PIXELS = 12;
export const SMALLEST_RATE_PIXELS = 11;
const DRAWN_TOKEN_RADIUS = HEX_RADIUS * MARK.token.radius;
const WIDEST_PORT_FONT = HEX_RADIUS * MARK.port.widestFont;
const WIDEST_TOKEN_RADIUS = 0.36;

// @FollowsBlueprint utils-geometry
export function measureSmallestFont(pixelsPerUnit: number): number {
  return SMALLEST_TEXT_PIXELS / pixelsPerUnit;
}

export function measureNumeralFont(smallestFont: number): number {
  return smallestFont / SEEN_DEPTH;
}

export function measureTokenRadius(smallestFont: number): number {
  const wanted = measureNumeralFont(smallestFont) / MARK.token.widestNumeral;
  return Math.min(Math.max(DRAWN_TOKEN_RADIUS, wanted), WIDEST_TOKEN_RADIUS);
}

export function measurePortScale(smallestFont: number): number {
  return Math.max(MARK.port.smallest, smallestFont / WIDEST_PORT_FONT);
}
