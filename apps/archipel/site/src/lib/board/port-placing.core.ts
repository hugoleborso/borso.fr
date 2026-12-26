import type { TileId } from '@domain/board/board.types';
import {
  averagePoints,
  HEX_RADIUS,
  isSamePoint,
  listHexCorners,
  type Point,
} from './board-geometry.core';
import type { Bounds, PortAnchor } from './board-layout.core';
import { traceWholePiers } from './board-pier.utils';
import {
  measureNearestBerth,
  measureSignRadius,
  type MooredSign,
  traceSign,
} from './board-port.utils';
import { MARK } from './board-proportions.utils';
import {
  isWithin,
  moveShape,
  type Shape,
  traceBox,
  traceGroundDisc,
  traceShape,
} from './board-shape.utils';
import { projectGround } from './board-tilt.utils';
import { measureStrain, type Surroundings } from './port-strain.core';

const HALF = 2;
const ORIGIN: Point = { x: 0, y: 0 };

interface Berth {
  readonly beyond: number;
  readonly aside: number;
}

const NEAREST_BERTH: Berth = { beyond: 0, aside: 0 };
const SWEEP = { beyond: 0.1, stepsBeyond: 10, aside: 0.16, stepsAside: 4 };
const FINE_STEP: Berth = { beyond: 0.05, aside: 0.08 };
const DRIFT_WEIGHT: Berth = { beyond: 0.27, aside: 0.5 };
const SWEPT_SIDES = Array.from({ length: SWEEP.stepsAside }, (_, step) => step + 1);
const SWEPT_BERTHS: readonly Berth[] = Array.from(
  { length: SWEEP.stepsBeyond },
  (_, step) => step * SWEEP.beyond,
).flatMap((beyond) =>
  [0, ...SWEPT_SIDES.flatMap((side) => [side, -side])].map((side) => ({
    beyond,
    aside: side * SWEEP.aside,
  })),
);

const FURTHEST_BERTH: Berth = {
  beyond: (SWEEP.stepsBeyond - 1) * SWEEP.beyond + FINE_STEP.beyond,
  aside: SWEEP.stepsAside * SWEEP.aside + FINE_STEP.aside,
};

export interface PortLayout extends PortAnchor, MooredSign {}

export interface AnchoredPirate {
  readonly tile: TileId;
  readonly outline: Shape;
}

export interface PortRoom {
  readonly frame: Bounds;
  readonly scale: number;
  readonly tokenRadius: number;
  readonly keepsToItsTile: boolean;
  readonly landCentres: readonly Point[];
  readonly pieces: readonly Shape[];
  readonly pirate: AnchoredPirate | null;
  readonly controls: readonly Shape[];
}

export function traceFrame({ left, top, width, height }: Bounds): Shape {
  return traceBox({ centre: { x: left + width / HALF, y: top + height / HALF }, width, height });
}

export function traceTile(centre: Point): Shape {
  return traceShape(listHexCorners(centre, HEX_RADIUS));
}

export function traceCornerRoom(corner: Point): Shape {
  return traceGroundDisc(corner, HEX_RADIUS * MARK.port.cornerRoom);
}

function placeBerth({ corners, outward }: PortAnchor, scale: number, berth: Berth): Point {
  const coast = averagePoints(corners);
  const beyond = measureNearestBerth(scale) + berth.beyond;
  const away = projectGround({
    x: outward.x * beyond - outward.y * berth.aside,
    y: outward.y * beyond + outward.x * berth.aside,
  });
  return { x: coast.x + away.x, y: coast.y + away.y };
}

function listShapesNear(port: PortAnchor, scale: number, shapes: readonly Shape[]): Shape[] {
  const coast = averagePoints(port.corners);
  const beyond = measureNearestBerth(scale) + FURTHEST_BERTH.beyond;
  const reach = Math.hypot(beyond, FURTHEST_BERTH.aside) + measureSignRadius(scale);
  return shapes.filter((shape) => isWithin(coast, reach, shape));
}

function listLandCorners(landCentres: readonly Point[]): Point[] {
  const corners = landCentres.flatMap((centre) => listHexCorners(centre, HEX_RADIUS));
  return corners.filter(
    (corner, index) => corners.findIndex((other) => isSamePoint(other, corner)) === index,
  );
}

function measureDrift({ beyond, aside }: Berth): number {
  return beyond * DRIFT_WEIGHT.beyond + Math.abs(aside) * DRIFT_WEIGHT.aside;
}

function findCalmestBerth(
  port: PortAnchor,
  scale: number,
  around: Surroundings,
  berths: readonly Berth[],
): Berth {
  const drawn = traceSign({ sign: ORIGIN, scale });
  let calmest = { strain: Infinity, berth: NEAREST_BERTH };
  for (const berth of berths) {
    const { corners } = port;
    const sign = placeBerth(port, scale, berth);
    const outline = {
      sign: moveShape(drawn, sign),
      traceWholePiers: () => traceWholePiers({ sign, corners }),
    };
    const drift = measureDrift(berth);
    // Stryker disable next-line ArithmeticOperator: equivalent mutant, a higher limit only counts further a berth already too strained to be the calmest.
    const most = calmest.strain - drift;
    const strain = drift + measureStrain(outline, around, most);
    if (strain < calmest.strain) calmest = { strain, berth };
    if (strain === 0) break;
  }
  return calmest.berth;
}

function listBerthsAround({ beyond, aside }: Berth): Berth[] {
  const distances = [beyond, beyond - FINE_STEP.beyond, beyond + FINE_STEP.beyond];
  const sides = [aside, aside - FINE_STEP.aside, aside + FINE_STEP.aside];
  return distances.flatMap((distance) => sides.map((side) => ({ beyond: distance, aside: side })));
}

function moorPort(port: PortAnchor, scale: number, around: Surroundings): PortLayout {
  const swept = findCalmestBerth(port, scale, around, SWEPT_BERTHS);
  const berth = findCalmestBerth(port, scale, around, listBerthsAround(swept));
  return { ...port, sign: placeBerth(port, scale, berth), scale };
}

// @FollowsBlueprint core-view-projection
export function standPorts(anchors: readonly PortAnchor[], room: PortRoom): PortLayout[] {
  const { pirate, scale } = room;
  const land = room.landCentres.map(traceTile);
  const corners = listLandCorners(room.landCentres).map(traceCornerRoom);
  const forbidden = [
    pirate?.outline,
    ...room.controls,
    ...room.landCentres.map((centre) => traceGroundDisc(centre, room.tokenRadius)),
  ].filter((shape) => shape !== undefined);
  const frame = traceFrame(room.frame);
  const moorAmong = (port: PortAnchor, others: readonly PortLayout[]) => {
    const keepNear = (shapes: readonly Shape[]) => listShapesNear(port, scale, shapes);
    return moorPort(port, scale, {
      frame,
      shores: room.keepsToItsTile ? [traceTile(port.sea)] : [],
      forbidden: keepNear(forbidden),
      taken: keepNear(others.map(traceSign)),
      takenPiers: keepNear(others.flatMap(traceWholePiers)),
      land: keepNear(land),
      corners: keepNear(corners),
      pieces: keepNear(room.pieces),
    });
  };
  const moored: PortLayout[] = [];
  for (const port of anchors) moored.push(moorAmong(port, moored));
  for (const [index, port] of anchors.entries())
    moored[index] = moorAmong(port, moored.toSpliced(index, 1));
  return moored;
}
