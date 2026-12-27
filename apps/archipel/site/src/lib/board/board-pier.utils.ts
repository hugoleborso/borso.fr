import { HEX_RADIUS, type Point } from './board-geometry.core';
import { measureSignRadius, type MooredSign } from './board-port.utils';
import { MARK } from './board-proportions.utils';
import { type Shape, traceShape } from './board-shape.utils';
import { formatGroundPlane, measureRise, unprojectGround } from './board-tilt.utils';

const HALF_TURN_DEGREES = 180;
const DECIMALS = 2;
const { pier } = MARK.port;

export const PLANK_PITCH = HEX_RADIUS * pier.pitch;

export interface PierEnds {
  readonly sign: Point;
  readonly corners: readonly [Point, Point];
}

export interface PierRun {
  readonly plane: string;
  readonly start: number;
  readonly planks: number;
}

// @FollowsBlueprint utils-geometry
export function traceWholePiers({ sign, corners }: PierEnds): Shape[] {
  return corners.map((corner) => traceShape([sign, corner]));
}

export function layOutPiers({ sign, scale, corners }: PierEnds & MooredSign): PierRun[] {
  const deck = { x: sign.x, y: sign.y + measureRise(HEX_RADIUS * pier.drop) };
  const signGround = unprojectGround(sign);
  return corners.map((corner) => {
    const cornerGround = unprojectGround(corner);
    const across = cornerGround.x - signGround.x;
    const down = cornerGround.y - signGround.y;
    const end = Math.hypot(across, down) * pier.reach;
    const hidden = measureSignRadius(scale) * pier.underSign;
    const planks = Math.max(0, Math.ceil((end - hidden) / PLANK_PITCH));
    const degrees = (Math.atan2(down, across) * HALF_TURN_DEGREES) / Math.PI;
    return {
      plane: `${formatGroundPlane(deck)} rotate(${Number(degrees.toFixed(DECIMALS))})`,
      start: end - planks * PLANK_PITCH,
      planks,
    };
  });
}
