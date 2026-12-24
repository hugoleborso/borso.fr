import { formatPoints } from './board-drawing.utils';
import { HEX_RADIUS, listGroundHexCorners, type Point } from './board-geometry.core';
import { MARK } from './board-proportions.utils';
import { unprojectGround } from './board-tilt.utils';

function swell(along: number, across: number): number {
  const { slow, fast } = MARK.shore.swell;
  return (
    slow.share * Math.sin(along * slow.along + slow.twist * Math.sin(across * slow.across)) +
    fast.share * Math.sin(across * fast.across + along * fast.along + fast.start)
  );
}

// @FollowsBlueprint utils-geometry
export function bendShore({ x, y }: Point): Point {
  const along = x / HEX_RADIUS;
  const down = y / HEX_RADIUS;
  const reach = HEX_RADIUS * MARK.shore.bend;
  return { x: x + reach * swell(along, down), y: y + reach * swell(down, along) };
}

export function traceShore(centre: Point): Point[] {
  const { radius, pointsPerSide } = MARK.shore;
  const corners = listGroundHexCorners(centre, HEX_RADIUS * radius);
  const ends = [...corners.slice(1), ...corners];
  return corners.flatMap((start, side) =>
    ends.slice(side, side + 1).flatMap((end) =>
      Array.from({ length: pointsPerSide }, (_, step) => {
        const share = step / pointsPerSide;
        return bendShore({
          x: start.x + (end.x - start.x) * share,
          y: start.y + (end.y - start.y) * share,
        });
      }),
    ),
  );
}

export function formatShore(landCentres: readonly Point[]): string {
  return landCentres
    .map((centre) => `M${formatPoints(traceShore(unprojectGround(centre)))}Z`)
    .join('');
}
