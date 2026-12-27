import type { TileId } from '@domain/board/board.types';
import {
  averagePoints,
  HEX_RADIUS,
  isSamePoint,
  listHexCorners,
  type Point,
} from './board-geometry.core';
import type { Bounds, PortAnchor } from './board-layout.core';
import { SMALLEST_RATE_PIXELS, SMALLEST_TEXT_PIXELS } from './board-legibility.core';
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
import {
  type Berth,
  FINE_STEP,
  FINEST_STEP,
  FIRST_BERTH,
  FURTHEST_BERTH,
  listBerthsAround,
  listBerthsBeside,
  measureDrift,
  placeBerth,
  SWEPT_BERTHS,
  WIDE_BERTHS,
  WIDEST_BERTH,
} from './port-berth.utils';
import { FORBIDDEN_WEIGHT, measureStrain, type Surroundings } from './port-strain.core';
import { measureTangle, settleFleet, type ShipOutline } from './port-tangle.core';

const { port: PROPORTIONS } = MARK;
const HALF = 2;
const ORIGIN: Point = { x: 0, y: 0 };

const TIGHT_SHARE = SMALLEST_RATE_PIXELS / SMALLEST_TEXT_PIXELS;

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

function listShapesNear(port: PortAnchor, reach: number, shapes: readonly Shape[]): Shape[] {
  const coast = averagePoints(port.corners);
  return shapes.filter((shape) => isWithin(coast, reach, shape));
}

function listLandCorners(landCentres: readonly Point[]): Point[] {
  const corners = landCentres.flatMap((centre) => listHexCorners(centre, HEX_RADIUS));
  return corners.filter(
    (corner, index) => corners.findIndex((other) => isSamePoint(other, corner)) === index,
  );
}

function findCalmestBerth(
  port: PortAnchor,
  scale: number,
  around: Surroundings,
  berths: readonly Berth[],
): Berth {
  const sail = traceSail({ ship: ORIGIN, scale });
  const hull = traceHull({ ship: ORIGIN, scale });
  let calmest = { strain: Infinity, berth: FIRST_BERTH };
  for (const berth of berths) {
    const drift = measureDrift(berth);
    // Stryker disable next-line ConditionalExpression,EqualityOperator: equivalent mutant, a berth that drifts further than the calmest strains is never calmer, only slower to measure.
    if (drift >= calmest.strain) continue;
    const { corners } = port;
    const ship = placeBerth(port, berth);
    const outline = {
      sail: moveShape(sail, ship),
      hull: moveShape(hull, ship),
      tracePiers: () => tracePiers({ ship, corners }),
      traceWholePiers: () => traceWholePiers({ ship, corners }),
    };
    // Stryker disable next-line ArithmeticOperator: equivalent mutant, a higher limit only counts further a berth already too strained to be the calmest.
    const most = calmest.strain - drift;
    const strain = drift + measureStrain(outline, around, most);
    if (strain < calmest.strain) calmest = { strain, berth };
    if (strain === 0) break;
  }
  return calmest.berth;
}

function moorPort(
  port: PortAnchor,
  scale: number,
  around: Surroundings,
  search: { readonly berths: readonly Berth[]; readonly step: Berth },
): PortLayout {
  const swept = findCalmestBerth(port, scale, around, search.berths);
  const berth = findCalmestBerth(port, scale, around, listBerthsAround(swept, search.step));
  return { ...port, ship: placeBerth(port, berth), scale };
}

function traceShip(moored: Moored): Shape[] {
  return [traceSail(moored), traceHull(moored)];
}

function outline(port: PortLayout): ShipOutline {
  return { body: traceShip(port), piers: traceWholePiers(port) };
}

// @FollowsBlueprint core-view-projection
export function standPorts(anchors: readonly PortAnchor[], room: PortRoom): PortLayout[] {
  const land = room.landCentres.map(traceTile);
  const corners = listLandCorners(room.landCentres).map(traceCornerRoom);
  const forbidden = [
    room.pirate?.outline,
    ...room.controls,
    ...room.landCentres.map((centre) => traceGroundDisc(centre, room.tokenRadius)),
  ].filter((shape) => shape !== undefined);
  const frame = traceFrame(room.frame);
  const surround = (
    port: PortAnchor,
    { scale, furthest }: { readonly scale: number; readonly furthest: number },
    others: readonly PortLayout[],
  ) => {
    const reach = furthest + HEX_RADIUS * scale;
    const keepNear = (shapes: readonly Shape[]) => listShapesNear(port, reach, shapes);
    return {
      frame,
      shores: room.keepsToItsTile ? [traceTile(port.sea)] : [],
      forbidden: keepNear(forbidden),
      forbiddenWeight: FORBIDDEN_WEIGHT.eased,
      taken: keepNear(others.flatMap(traceShip)),
      takenPiers: keepNear(others.flatMap(traceWholePiers)),
      land: keepNear(land),
      corners: keepNear(corners),
      pieces: keepNear(room.pieces),
    };
  };
  const moorInTurn = (scale: number) => {
    const ports: PortLayout[] = [];
    const search = { berths: SWEPT_BERTHS, step: FINE_STEP };
    for (const port of anchors)
      ports.push(
        moorPort(port, scale, surround(port, { scale, furthest: FURTHEST_BERTH }, ports), search),
      );
    return ports;
  };
  const moorStrictly = (
    port: PortLayout,
    others: readonly PortLayout[],
    berths: readonly Berth[],
  ) => {
    const around = surround(port, { scale: port.scale, furthest: WIDEST_BERTH }, others);
    const strict = {
      ...around,
      forbidden: [...around.forbidden, ...around.taken],
      forbiddenWeight: FORBIDDEN_WEIGHT.strict,
      taken: [],
    };
    return moorPort(port, port.scale, strict, { berths, step: FINEST_STEP });
  };
  return [
    ...settleFleet<PortLayout>(
      { wanted: room.scale, smallest: room.scale * TIGHT_SHARE },
      {
        moorInTurn,
        moorBeside: (port, others) => moorStrictly(port, others, listBerthsBeside(port, port.ship)),
        moorAnywhere: (port, others) => moorStrictly(port, others, WIDE_BERTHS),
        measure: (port, others) =>
          measureTangle(outline(port), { frame, forbidden }, others.map(outline)),
      },
    ),
  ];
}
