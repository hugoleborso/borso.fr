import type { Point } from './board-geometry.core';

const CAMERA_TILT_DEGREES = 38;
const HALF_TURN_DEGREES = 180;
const CAMERA_TILT = (CAMERA_TILT_DEGREES * Math.PI) / HALF_TURN_DEGREES;
const DECIMALS = 4;

export const SEEN_DEPTH = Math.cos(CAMERA_TILT);
const SEEN_HEIGHT = Math.sin(CAMERA_TILT);

// @FollowsBlueprint utils-geometry
export function projectGround({ x, y }: Point): Point {
  return { x, y: y * SEEN_DEPTH };
}

export function unprojectGround({ x, y }: Point): Point {
  return { x, y: y / SEEN_DEPTH };
}

export function measureRise(height: number): number {
  return height * SEEN_HEIGHT;
}

export function formatGroundPlane({ x, y }: Point): string {
  return `translate(${Number(x.toFixed(DECIMALS))} ${Number(y.toFixed(DECIMALS))}) scale(1 ${Number(SEEN_DEPTH.toFixed(DECIMALS))})`;
}

export function raiseAbove({ x, y }: Point, height: number): Point {
  return { x, y: y - measureRise(height) };
}
