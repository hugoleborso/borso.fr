import { roundForSvg } from './board-drawing.utils';
import type { Point } from './board-geometry.core';
import { type Shape, traceShape } from './board-shape.utils';
import { unprojectGround } from './board-tilt.utils';

const SEEN_FROM_SHARE = 0.45;

interface PierEnds {
  readonly ship: Point;
  readonly corners: readonly [Point, Point];
}

// @FollowsBlueprint utils-geometry
export function tracePiers({ ship, corners }: PierEnds): Shape[] {
  return corners.map((corner) =>
    traceShape([
      {
        x: ship.x + (corner.x - ship.x) * SEEN_FROM_SHARE,
        y: ship.y + (corner.y - ship.y) * SEEN_FROM_SHARE,
      },
      corner,
    ]),
  );
}

function formatGroundPoint(point: Point): string {
  const { x, y } = unprojectGround(point);
  return `${roundForSvg(x)} ${roundForSvg(y)}`;
}

export function traceWholePiers({ ship, corners }: PierEnds): Shape[] {
  return corners.map((corner) => traceShape([ship, corner]));
}

export function formatPiers({ ship, corners }: PierEnds): string[] {
  return corners.map((corner) => `M${formatGroundPoint(corner)}L${formatGroundPoint(ship)}`);
}
