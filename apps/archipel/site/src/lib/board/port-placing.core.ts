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
import {
  type Berth,
  FINE_STEP,
  FINEST_STEP,
  FURTHEST_BERTH,
  listBerthsAround,
  listBerthsBeside,
  measureDrift,
  NEAREST_BERTH,
  placeBerth,
  SWEPT_BERTHS,
  WIDE_BERTHS,
  WIDEST_BERTH,
} from './port-berth.utils';
import { FORBIDDEN_WEIGHT, measureStrain, type Surroundings } from './port-strain.core';
import { measureTangle, type PortOutline, settlePorts } from './port-tangle.core';

const HALF = 2;
const ORIGIN: Point = { x: 0, y: 0 };

const TIGHT_SHARE = SMALLEST_RATE_PIXELS / SMALLEST_TEXT_PIXELS;

export interface PortLayout extends PortAnchor, MooredSign {}

export interface AnchoredPirate {
  readonly tile: TileId;
  readonly outline: Shape;
}

export interface TracedLand {
  readonly tiles: readonly Shape[];
  readonly corners: readonly Shape[];
  readonly numbers: readonly Shape[];
}

export interface PortRoom {
  readonly frame: Bounds;
  readonly scale: number;
  readonly keepsToItsTile: boolean;
  readonly land: TracedLand;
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

export function traceLand(landCentres: readonly Point[], tokenRadius: number): TracedLand {
  return {
    tiles: landCentres.map(traceTile),
    corners: listLandCorners(landCentres).map(traceCornerRoom),
    numbers: landCentres.map((centre) => traceGroundDisc(centre, tokenRadius)),
  };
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
    const drift = measureDrift(berth);
    // Stryker disable next-line ConditionalExpression,EqualityOperator: equivalent mutant, a berth that drifts further than the calmest strains is never calmer, only slower to measure.
    if (drift >= calmest.strain) continue;
    const { corners } = port;
    const sign = placeBerth(port, scale, berth);
    const outline = {
      sign: moveShape(drawn, sign),
      traceWholePiers: () => traceWholePiers({ sign, corners }),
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
  return { ...port, sign: placeBerth(port, scale, berth), scale };
}

function outlineOnce(): (port: PortLayout) => PortOutline {
  const outlines = new Map<PortLayout, PortOutline>();
  return (port) => {
    const outline = outlines.get(port) ?? { sign: traceSign(port), piers: traceWholePiers(port) };
    outlines.set(port, outline);
    return outline;
  };
}

// @FollowsBlueprint core-view-projection
export function standPorts(anchors: readonly PortAnchor[], room: PortRoom): PortLayout[] {
  const { tiles, corners, numbers } = room.land;
  const forbidden = [room.pirate?.outline, ...room.controls, ...numbers].filter(
    (shape) => shape !== undefined,
  );
  const frame = traceFrame(room.frame);
  const outline = outlineOnce();
  const surround = (
    port: PortAnchor,
    { scale, furthest }: { readonly scale: number; readonly furthest: number },
    others: readonly PortLayout[],
  ) => {
    const reach = measureNearestBerth(scale) + furthest + measureSignRadius(scale);
    const keepNear = (shapes: readonly Shape[]) => listShapesNear(port, reach, shapes);
    return {
      frame,
      shores: room.keepsToItsTile ? [traceTile(port.sea)] : [],
      forbidden: keepNear(forbidden),
      forbiddenWeight: FORBIDDEN_WEIGHT.eased,
      taken: keepNear(others.map((other) => outline(other).sign)),
      takenPiers: keepNear(others.flatMap((other) => outline(other).piers)),
      land: keepNear(tiles),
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
    ...settlePorts<PortLayout>(
      { wanted: room.scale, smallest: room.scale * TIGHT_SHARE },
      {
        moorInTurn,
        moorBeside: (port, others) => moorStrictly(port, others, listBerthsBeside(port)),
        moorAnywhere: (port, others) => moorStrictly(port, others, WIDE_BERTHS),
        measure: (port, others) =>
          measureTangle(outline(port), { frame, forbidden }, others.map(outline)),
      },
    ),
  ];
}
