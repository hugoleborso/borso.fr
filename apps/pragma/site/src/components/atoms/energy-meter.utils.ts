/** @Feature setlists */

import { clamp } from '../../lib/clamp.utils';

const PIXELS_PER_LEVEL = 32;
const SHORTEST_BAR_RATIO = 0.28;

// @FollowsBlueprint utils-pure-module
export function levelFromTravel(
  startLevel: number,
  horizontalTravel: number,
  minimum: number,
  maximum: number,
): number | null {
  if (!Number.isFinite(horizontalTravel)) return null;
  const stepped = startLevel + Math.round(horizontalTravel / PIXELS_PER_LEVEL);
  return clamp(stepped, minimum, maximum);
}

// @FollowsBlueprint utils-pure-module
export function isSlideAlongBars(horizontalTravel: number, verticalTravel: number): boolean {
  return Math.abs(horizontalTravel) > Math.abs(verticalTravel);
}

// @FollowsBlueprint utils-pure-module
export function barHeightRatio(level: number, minimum: number, maximum: number): number {
  if (maximum <= minimum) return 1;
  const position = (level - minimum) / (maximum - minimum);
  return SHORTEST_BAR_RATIO + (1 - SHORTEST_BAR_RATIO) * position;
}

export interface SlideGesture {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly startLevel: number;
  readonly isSliding: boolean;
}

export interface PointerPlace {
  readonly pointerId: number;
  readonly clientX: number;
  readonly clientY: number;
}

export interface LevelScale {
  readonly value: number;
  readonly minimum: number;
  readonly maximum: number;
}

export interface Slide {
  readonly gesture: SlideGesture;
  readonly level: number;
}

// @FollowsBlueprint utils-pure-module
export function followSlide(
  gesture: SlideGesture | null,
  { pointerId, clientX, clientY }: PointerPlace,
  { value, minimum, maximum }: LevelScale,
): Slide | null {
  if (gesture?.pointerId !== pointerId) return null;
  const across = clientX - gesture.startX;
  const level = levelFromTravel(gesture.startLevel, across, minimum, maximum);
  if (level === null || level === value) return null;
  const isSliding = gesture.isSliding || isSlideAlongBars(across, clientY - gesture.startY);
  return isSliding ? { gesture: { ...gesture, isSliding }, level } : null;
}
