import { HEX_RADIUS } from './board-geometry.core';
import type { BoardSize } from './board-layout.core';
import { measureSignRadius } from './board-port.utils';
import { MARK } from './board-proportions.utils';

export const SMALLEST_TEXT_PIXELS = 12;
export const SMALLEST_RATE_PIXELS = 11;
const WIDEST_TOKEN_RADIUS = 0.36;

// @FollowsBlueprint utils-geometry
export function measureSmallestFont(pixelsPerUnit: number): number {
  return SMALLEST_TEXT_PIXELS / pixelsPerUnit;
}

export function measureTokenRadius(size: BoardSize, smallestFont: number): number {
  const { radius, scale, font } = MARK.token;
  const drawn = HEX_RADIUS * radius * scale[size];
  return Math.min(Math.max(drawn, smallestFont / font), WIDEST_TOKEN_RADIUS);
}

export function measureTokenFont(radius: number, smallestFont: number): number {
  return Math.max(radius * MARK.token.font, smallestFont);
}

export function measurePortScale(size: BoardSize, smallestFont: number): number {
  const { scale, widestFont } = MARK.port;
  return Math.max(scale[size], smallestFont / (measureSignRadius(1) * widestFont));
}
