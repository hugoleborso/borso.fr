import { HEX_RADIUS, measureDistance, type Point } from '@site/lib/board/board-geometry.core';
import { SEEN_DEPTH, unprojectGround } from '@site/lib/board/board-tilt.utils';
import type { Bounds } from '@site/lib/board/board-layout.core';

export interface Viewport {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface Fit {
  readonly pixelsPerUnit: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

export const MINIMUM_TAP_TARGET_PIXELS = 44;
const HALF = 2;

// @FollowsBlueprint utils-geometry
export function computeFit(bounds: Bounds, viewport: Viewport): Fit {
  const pixelsPerUnit = Math.min(viewport.width / bounds.width, viewport.height / bounds.height);
  return {
    pixelsPerUnit,
    offsetX: (viewport.width - bounds.width * pixelsPerUnit) / HALF,
    offsetY: (viewport.height - bounds.height * pixelsPerUnit) / HALF,
  };
}

export function clientToBoard(client: Point, bounds: Bounds, viewport: Viewport): Point {
  const fit = computeFit(bounds, viewport);
  return {
    x: bounds.left + (client.x - viewport.left - fit.offsetX) / fit.pixelsPerUnit,
    y: bounds.top + (client.y - viewport.top - fit.offsetY) / fit.pixelsPerUnit,
  };
}

export function boardToViewport(spot: Point, bounds: Bounds, viewport: Viewport): Point {
  const fit = computeFit(bounds, viewport);
  return {
    x: fit.offsetX + (spot.x - bounds.left) * fit.pixelsPerUnit,
    y: fit.offsetY + (spot.y - bounds.top) * fit.pixelsPerUnit,
  };
}

export function measureTapReach(pixelsPerUnit: number, leastReach = HEX_RADIUS): number {
  const shallowest = pixelsPerUnit * SEEN_DEPTH;
  return Math.max(MINIMUM_TAP_TARGET_PIXELS / HALF / shallowest, leastReach);
}

export function pickNearest<TCandidate>(
  point: Point,
  candidates: readonly TCandidate[],
  locate: (candidate: TCandidate) => Point,
  reach: number,
): TCandidate | null {
  let nearest: TCandidate | null = null;
  let nearestDistance = reach;
  for (const candidate of candidates) {
    const distance = measureDistance(point, locate(candidate));
    if (distance <= nearestDistance) {
      nearest = candidate;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function pickTappedTarget<TTarget extends { readonly at: Point }>(
  client: Point,
  viewport: Viewport,
  bounds: Bounds,
  targets: readonly TTarget[],
  leastReach?: number,
): TTarget | null {
  const reach = measureTapReach(computeFit(bounds, viewport).pixelsPerUnit, leastReach);
  return pickNearest(
    unprojectGround(clientToBoard(client, bounds, viewport)),
    targets,
    (target) => unprojectGround(target.at),
    reach,
  );
}
