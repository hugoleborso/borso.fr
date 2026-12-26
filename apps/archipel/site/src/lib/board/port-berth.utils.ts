import { averagePoints, type Point } from './board-geometry.core';
import type { PortAnchor } from './board-layout.core';
import { measureNearestBerth, type MooredSign } from './board-port.utils';
import { projectGround, unprojectGround } from './board-tilt.utils';

const HALF = 2;

export interface Berth {
  readonly beyond: number;
  readonly aside: number;
}

export const NEAREST_BERTH: Berth = { beyond: 0, aside: 0 };
const SWEEP = { beyond: 0.1, stepsBeyond: 10, aside: 0.16, stepsAside: 4 };
export const FINE_STEP: Berth = { beyond: 0.05, aside: 0.08 };
const DRIFT_WEIGHT: Berth = { beyond: 0.27, aside: 0.5 };
const SWEPT_SIDES = Array.from({ length: SWEEP.stepsAside }, (_, step) => step + 1);
export const SWEPT_BERTHS: readonly Berth[] = Array.from(
  { length: SWEEP.stepsBeyond },
  (_, step) => step * SWEEP.beyond,
).flatMap((beyond) =>
  [0, ...SWEPT_SIDES.flatMap((side) => [side, -side])].map((side) => ({
    beyond,
    aside: side * SWEEP.aside,
  })),
);

export const FURTHEST_BERTH = Math.hypot(
  (SWEEP.stepsBeyond - 1) * SWEEP.beyond + FINE_STEP.beyond,
  SWEEP.stepsAside * SWEEP.aside + FINE_STEP.aside,
);

export const WIDEST_BERTH = 1.65;
const WIDE = { step: 0.075, stepsCloser: 2, stepsBeyond: 24, stepsAside: 18 };
const CLOSEST_BERTH = -WIDE.stepsCloser * WIDE.step;
export const FINEST_STEP: Berth = { beyond: 0.025, aside: 0.025 };

export const WIDE_BERTHS: readonly Berth[] = Array.from({ length: WIDE.stepsBeyond }, (_, far) =>
  Array.from({ length: WIDE.stepsAside * HALF + 1 }, (__, side) => ({
    beyond: CLOSEST_BERTH + far * WIDE.step,
    aside: (side - WIDE.stepsAside) * WIDE.step,
  })),
)
  .flat()
  .filter(
    ({ beyond, aside }) => Math.hypot(beyond, aside) + FINEST_STEP.beyond * HALF <= WIDEST_BERTH,
  )
  .toSorted((one, other) => measureDrift(one) - measureDrift(other));
const NUDGE = { step: 0.05, steps: 6 };
const NUDGES = Array.from({ length: NUDGE.steps * HALF + 1 }, (_, step) => step - NUDGE.steps);

// @FollowsBlueprint utils-geometry
export function measureDrift({ beyond, aside }: Berth): number {
  return beyond * DRIFT_WEIGHT.beyond + Math.abs(aside) * DRIFT_WEIGHT.aside;
}

export function listBerthsAround({ beyond, aside }: Berth, step: Berth): Berth[] {
  const distances = [beyond, beyond - step.beyond, beyond + step.beyond];
  const sides = [aside, aside - step.aside, aside + step.aside];
  return distances.flatMap((distance) => sides.map((side) => ({ beyond: distance, aside: side })));
}

export function placeBerth({ corners, outward }: PortAnchor, scale: number, berth: Berth): Point {
  const coast = averagePoints(corners);
  const beyond = measureNearestBerth(scale) + berth.beyond;
  const away = projectGround({
    x: outward.x * beyond - outward.y * berth.aside,
    y: outward.y * beyond + outward.x * berth.aside,
  });
  return { x: coast.x + away.x, y: coast.y + away.y };
}

function readBerth({ corners, outward, sign, scale }: PortAnchor & MooredSign): Berth {
  const coast = averagePoints(corners);
  const away = unprojectGround({ x: sign.x - coast.x, y: sign.y - coast.y });
  return {
    beyond: away.x * outward.x + away.y * outward.y - measureNearestBerth(scale),
    aside: away.y * outward.x - away.x * outward.y,
  };
}

export function listBerthsBeside(port: PortAnchor & MooredSign): Berth[] {
  const { beyond, aside } = readBerth(port);
  return NUDGES.flatMap((far) =>
    NUDGES.map((side) => ({
      beyond: Math.max(CLOSEST_BERTH, beyond + far * NUDGE.step),
      aside: aside + side * NUDGE.step,
    })),
  );
}
