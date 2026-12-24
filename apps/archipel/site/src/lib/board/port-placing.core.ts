import type { TileId } from '@domain/board/board.types';
import {
  averagePoints,
  HEX_RADIUS,
  isSamePoint,
  listHexCorners,
  type Point,
} from './board-geometry.core';
import type { Bounds, PortAnchor } from './board-layout.core';
import { tracePiers, traceWholePiers } from './board-pier.utils';
import { MARK } from './board-proportions.utils';
import {
  isWithin,
  moveShape,
  type Shape,
  traceBox,
  traceGroundDisc,
  traceShape,
  traceTrimmedBox,
} from './board-shape.utils';
import { projectGround } from './board-tilt.utils';
import { measureStrain, type Surroundings } from './port-strain.core';

const { port: PROPORTIONS } = MARK;
const HALF = 2;
const ORIGIN: Point = { x: 0, y: 0 };

interface Berth {
  readonly beyond: number;
  readonly aside: number;
}

const FIRST_BERTH: Berth = { beyond: 0.32, aside: 0 };
const SWEEP = { beyond: 0.1, stepsBeyond: 10, aside: 0.16, stepsAside: 4 };
const FINE_STEP: Berth = { beyond: 0.05, aside: 0.08 };
const DRIFT_WEIGHT: Berth = { beyond: 0.12, aside: 0.5 };
const SWEPT_SIDES = Array.from({ length: SWEEP.stepsAside }, (_, step) => step + 1);
const SWEPT_BERTHS: readonly Berth[] = Array.from(
  { length: SWEEP.stepsBeyond },
  (_, step) => FIRST_BERTH.beyond + step * SWEEP.beyond,
).flatMap((beyond) =>
  [0, ...SWEPT_SIDES.flatMap((side) => [side, -side])].map((side) => ({
    beyond,
    aside: side * SWEEP.aside,
  })),
);
const MOVES_AROUND: readonly Berth[] = [0, -1, 1].flatMap((beyond) =>
  [0, -1, 1].map((aside) => ({
    beyond: beyond * FINE_STEP.beyond,
    aside: aside * FINE_STEP.aside,
  })),
);

const FURTHEST_BERTH = Math.hypot(
  FIRST_BERTH.beyond + (SWEEP.stepsBeyond - 1) * SWEEP.beyond + FINE_STEP.beyond,
  SWEEP.stepsAside * SWEEP.aside + FINE_STEP.aside,
);

export interface PortLayout extends PortAnchor {
  readonly ship: Point;
  readonly scale: number;
}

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

type Moored = Pick<PortLayout, 'ship' | 'scale'>;

export function traceFrame({ left, top, width, height }: Bounds): Shape {
  return traceBox({ centre: { x: left + width / HALF, y: top + height / HALF }, width, height });
}

export function traceTile(centre: Point): Shape {
  return traceShape(listHexCorners(centre, HEX_RADIUS));
}

export function traceCornerRoom(corner: Point): Shape {
  return traceGroundDisc(corner, HEX_RADIUS * PROPORTIONS.cornerRoom);
}

function tracePart(
  { ship, scale }: Moored,
  part: { readonly drop: number; readonly width: number; readonly height: number },
  trims: { readonly top: number; readonly bottom: number },
): Shape {
  const unit = HEX_RADIUS * scale;
  return traceTrimmedBox(
    {
      centre: { x: ship.x, y: ship.y + unit * part.drop },
      width: unit * part.width,
      height: unit * part.height,
    },
    {
      topLeft: unit * trims.top,
      topRight: unit * trims.top,
      bottomLeft: unit * trims.bottom,
      bottomRight: unit * trims.bottom,
    },
  );
}

export function traceSail(moored: Moored): Shape {
  return tracePart(moored, PROPORTIONS.rig, { top: 0, bottom: 0 });
}

export function traceHull(moored: Moored): Shape {
  const { hull } = PROPORTIONS;
  return tracePart(moored, hull, { top: hull.topTrim, bottom: hull.bottomTrim });
}

function placeBerth({ corners, outward }: PortAnchor, { beyond, aside }: Berth): Point {
  const coast = averagePoints(corners);
  const away = projectGround({
    x: outward.x * beyond - outward.y * aside,
    y: outward.y * beyond + outward.x * aside,
  });
  return { x: coast.x + away.x, y: coast.y + away.y };
}

function measureReach(scale: number): number {
  const { rig, hull } = PROPORTIONS;
  const height = Math.max(rig.height / HALF - rig.drop, hull.height / HALF - hull.drop);
  return FURTHEST_BERTH + HEX_RADIUS * scale * Math.hypot(height, hull.width / HALF);
}

function listShapesNear(port: PortAnchor, scale: number, shapes: readonly Shape[]): Shape[] {
  const coast = averagePoints(port.corners);
  const reach = measureReach(scale);
  return shapes.filter((shape) => isWithin(coast, reach, shape));
}

function listLandCorners(landCentres: readonly Point[]): Point[] {
  const corners = landCentres.flatMap((centre) => listHexCorners(centre, HEX_RADIUS));
  return corners.filter(
    (corner, index) => corners.findIndex((other) => isSamePoint(other, corner)) === index,
  );
}

function measureDrift({ beyond, aside }: Berth): number {
  return (beyond - FIRST_BERTH.beyond) * DRIFT_WEIGHT.beyond + Math.abs(aside) * DRIFT_WEIGHT.aside;
}

function findCalmestBerth(
  port: PortAnchor,
  scale: number,
  around: Surroundings,
  berths: readonly Berth[],
) {
  const sail = traceSail({ ship: ORIGIN, scale });
  const hull = traceHull({ ship: ORIGIN, scale });
  let calmest = { strain: Infinity, berth: FIRST_BERTH, stand: { ...port, ship: port.sea, scale } };
  for (const berth of berths) {
    const stand = { ...port, ship: placeBerth(port, berth), scale };
    const outline = {
      sail: moveShape(sail, stand.ship),
      hull: moveShape(hull, stand.ship),
      tracePiers: () => tracePiers(stand),
      traceWholePiers: () => traceWholePiers(stand),
    };
    const drift = measureDrift(berth);
    const strain = drift + measureStrain(outline, around, calmest.strain - drift);
    if (strain < calmest.strain) calmest = { strain, berth, stand };
    // Stryker disable next-line ConditionalExpression: equivalent mutant, no later berth can strain less than nothing.
    if (strain === 0) break;
  }
  return calmest;
}

function moorPort(port: PortAnchor, scale: number, around: Surroundings): PortLayout {
  const swept = findCalmestBerth(port, scale, around, SWEPT_BERTHS);
  if (swept.strain === 0) return swept.stand;
  const { beyond, aside } = swept.berth;
  const berthsAround = MOVES_AROUND.map((move) => ({
    beyond: beyond + move.beyond,
    aside: aside + move.aside,
  }));
  return findCalmestBerth(port, scale, around, berthsAround).stand;
}

// @FollowsBlueprint core-view-projection
export function standPorts(anchors: readonly PortAnchor[], room: PortRoom): PortLayout[] {
  const { pirate, scale } = room;
  const land = room.landCentres.map(traceTile);
  const corners = listLandCorners(room.landCentres).map(traceCornerRoom);
  const forbidden = [
    ...(pirate === null ? [] : [pirate.outline]),
    ...room.controls,
    ...room.landCentres.map((centre) => traceGroundDisc(centre, room.tokenRadius)),
  ];
  const taken: Shape[] = [];
  const takenPiers: Shape[] = [];
  const frame = traceFrame(room.frame);
  return anchors.map((port) => {
    const keepNear = (shapes: readonly Shape[]) => listShapesNear(port, scale, shapes);
    const around = {
      frame,
      shores: room.keepsToItsTile ? [traceTile(port.sea)] : [],
      forbidden: keepNear(forbidden),
      taken: keepNear(taken),
      takenPiers: keepNear(takenPiers),
      land: keepNear(land),
      corners: keepNear(corners),
      pieces: keepNear(room.pieces),
    };
    const stand = moorPort(port, scale, around);
    taken.push(traceSail(stand), traceHull(stand));
    takenPiers.push(...traceWholePiers(stand));
    return stand;
  });
}
