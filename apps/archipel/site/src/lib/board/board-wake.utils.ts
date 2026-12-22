import { HEX_RADIUS, type Point } from './board-geometry.core';
import { type Shape, traceShape } from './board-shape.utils';

const HALF = 2;
const WAKE_BEND_IN_RADII = 0.1;
const WAKE_END_SHARE = 0.7;

interface WakeEnds {
  readonly coin: Point;
  readonly corners: readonly [Point, Point];
  readonly outward: Point;
}

export interface Wake {
  readonly control: Point;
  readonly corner: Point;
}

// @FollowsBlueprint utils-geometry
export function bendWakes({ coin, corners, outward }: WakeEnds): Wake[] {
  return corners.map((corner, index) => {
    const offset = HEX_RADIUS * (index === 0 ? -WAKE_BEND_IN_RADII : WAKE_BEND_IN_RADII);
    const control = {
      x: (corner.x + coin.x) / HALF + outward.y * offset,
      y: (corner.y + coin.y) / HALF - outward.x * offset,
    };
    return { control, corner };
  });
}

function pointAlong(coin: Point, { control, corner }: Wake, share: number): Point {
  const mix = (start: number, middle: number, end: number) =>
    (start * (1 - share) + middle * share) * (1 - share) +
    (middle * (1 - share) + end * share) * share;
  return { x: mix(coin.x, control.x, corner.x), y: mix(coin.y, control.y, corner.y) };
}

export function traceWakes(port: WakeEnds): Shape[] {
  return bendWakes(port).map((wake) =>
    traceShape([pointAlong(port.coin, wake, WAKE_END_SHARE), wake.corner]),
  );
}
