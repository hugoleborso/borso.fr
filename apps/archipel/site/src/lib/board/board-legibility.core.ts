import { HEX_RADIUS } from './board-geometry.core';
import { MARK } from './board-proportions.utils';

export const SMALLEST_TEXT_PIXELS = 12;
const DRAWN_TOKEN_RADIUS = HEX_RADIUS * MARK.token.radius;
const DRAWN_TAG_FONT = HEX_RADIUS * MARK.port.tagFont;
const WIDEST_TOKEN_RADIUS = 0.36;

// @FollowsBlueprint utils-geometry
export function measureSmallestFont(pixelsPerUnit: number): number {
  return SMALLEST_TEXT_PIXELS / pixelsPerUnit;
}

export function measureTokenRadius(smallestFont: number): number {
  const wanted = smallestFont / MARK.token.wideFont;
  return Math.min(Math.max(DRAWN_TOKEN_RADIUS, wanted), WIDEST_TOKEN_RADIUS);
}

export function measureTagScale(smallestFont: number): number {
  return Math.max(1, smallestFont / DRAWN_TAG_FONT);
}
