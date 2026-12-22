import { averagePoints, HEX_RADIUS, listHexCorners, type Point } from './board-geometry.core';
import type { Bounds, PortAnchor } from './board-layout.core';
import { MARK } from './board-proportions.utils';
import {
  type Box,
  measureClash,
  measureSpill,
  type Shape,
  traceBox,
  traceDisc,
  traceRoundedBox,
  traceShape,
} from './board-shape.utils';
import { traceWakes } from './board-wake.utils';

const { port: PROPORTIONS } = MARK;
const HALF = 2;

export const PORT_COIN_RADIUS = HEX_RADIUS * PROPORTIONS.coin;
const PORT_COIN_REACH = PORT_COIN_RADIUS + HEX_RADIUS * PROPORTIONS.rim;
const DOT_REACH = HEX_RADIUS * (PROPORTIONS.dotOuter + PROPORTIONS.dotStroke / HALF);

const NEAREST_TO_THE_COAST = 0.37;
const STEP_BEYOND = 0.05;
const STEPS_BEYOND = 10;
const STEP_ASIDE = 0.08;
const STEPS_TO_EACH_SIDE = 4;
const BELOW_THE_COIN: Point = { x: 0, y: 1 };
const DISTANCES_FROM_THE_COAST = Array.from(
  { length: STEPS_BEYOND },
  (_, step) => NEAREST_TO_THE_COAST + step * STEP_BEYOND,
);
const SHIFTS_ASIDE = [
  0,
  ...Array.from({ length: STEPS_TO_EACH_SIDE }, (_, step) => (step + 1) * STEP_ASIDE).flatMap(
    (shift) => [shift, -shift],
  ),
];
const SIDES_OF_THE_COIN: readonly Point[] = [
  BELOW_THE_COIN,
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
];
const FORBIDDEN_WEIGHT = 100;
const CROWDED_WEIGHT = 10;
const RIM_WEIGHT = 0.01;

export interface PortLayout extends PortAnchor {
  readonly coin: Point;
  readonly tag: Box;
  readonly tagScale: number;
  readonly hasGlyph: boolean;
}

export interface PortRoom {
  readonly frame: Bounds;
  readonly tagScale: number;
  readonly tokenRadius: number;
  readonly keepsToItsTile: boolean;
  readonly landCentres: readonly Point[];
  readonly pieces: readonly Shape[];
  readonly controls: readonly Shape[];
}

export function traceFrame({ left, top, width, height }: Bounds): Shape {
  return traceBox({ centre: { x: left + width / HALF, y: top + height / HALF }, width, height });
}

export function traceTile(centre: Point): Shape {
  return traceShape(listHexCorners(centre, HEX_RADIUS));
}

export function traceCornerDot(corner: Point): Shape {
  return traceDisc(corner, DOT_REACH);
}

export function traceCoin(port: PortLayout): Shape {
  return traceDisc(port.coin, PORT_COIN_REACH);
}

export function traceTag({ tag, tagScale }: PortLayout): Shape {
  return traceRoundedBox(tag, HEX_RADIUS * tagScale * PROPORTIONS.tagRadius);
}

function measureTag(tagScale: number, hasGlyph: boolean) {
  const { tagWidth, tagMargin, tagGlyph, tagGlyphInset, tagHeight } = PROPORTIONS;
  const width = hasGlyph ? tagWidth + tagGlyph + tagGlyphInset : tagWidth;
  return {
    width: HEX_RADIUS * (tagScale * width + tagMargin),
    height: HEX_RADIUS * tagScale * tagHeight,
  };
}

interface StandChoice {
  readonly hasGlyph: boolean;
  readonly beyond: number;
  readonly aside: number;
  readonly side: Point;
}

const FIRST_STAND: StandChoice = {
  hasGlyph: false,
  beyond: NEAREST_TO_THE_COAST,
  aside: 0,
  side: BELOW_THE_COIN,
};

function standPort(port: PortAnchor, tagScale: number, choice: StandChoice): PortLayout {
  const { outward } = port;
  const { hasGlyph, beyond, aside, side } = choice;
  const coast = averagePoints(port.corners);
  const coin = {
    x: coast.x + outward.x * beyond - outward.y * aside,
    y: coast.y + outward.y * beyond + outward.x * aside,
  };
  const size = measureTag(tagScale, hasGlyph);
  const reach = PORT_COIN_REACH - HEX_RADIUS * PROPORTIONS.tagLap;
  const centre = {
    x: coin.x + side.x * (reach + size.width / HALF),
    y: coin.y + side.y * (reach + size.height / HALF),
  };
  return { ...port, coin, tag: { centre, ...size }, tagScale, hasGlyph };
}

function* walkStands(port: PortAnchor, tagScale: number): Generator<PortLayout> {
  const glyphChoices = port.trade.kind === 'resource' ? [true, false] : [false];
  for (const hasGlyph of glyphChoices)
    for (const beyond of DISTANCES_FROM_THE_COAST)
      for (const aside of SHIFTS_ASIDE)
        for (const side of SIDES_OF_THE_COIN)
          yield standPort(port, tagScale, { hasGlyph, beyond, aside, side });
}

interface Surroundings {
  readonly frame: Shape;
  readonly shores: readonly Shape[];
  readonly forbidden: readonly Shape[];
  readonly taken: readonly Shape[];
  readonly avoided: readonly Shape[];
  readonly pieces: readonly Shape[];
}

function sumOver(shapes: readonly Shape[], measure: (shape: Shape) => number): number {
  return shapes.reduce((total, shape) => total + measure(shape), 0);
}

function measureStrain(
  stand: PortLayout,
  { frame, shores, forbidden, taken, avoided, pieces }: Surroundings,
  leastSoFar: number,
): number {
  const tag = traceTag(stand);
  const coin = traceCoin(stand);
  const clash = (shape: Shape) => measureClash(tag, shape) + measureClash(coin, shape);
  const spill = (shore: Shape) => measureSpill(tag, shore) + measureSpill(coin, shore);
  const spilled = spill(frame) * FORBIDDEN_WEIGHT + sumOver(shores, spill);
  // Stryker disable next-line ConditionalExpression,EqualityOperator: equivalent mutant, this only spares the clashes of a stand that already loses.
  if (spilled >= leastSoFar) return spilled;
  return (
    spilled +
    sumOver(forbidden, clash) * FORBIDDEN_WEIGHT +
    sumOver(taken, clash) * CROWDED_WEIGHT +
    sumOver(avoided, clash) +
    sumOver(pieces, (figure) => measureClash(tag, figure)) * CROWDED_WEIGHT +
    sumOver(traceWakes(stand), (wake) => measureClash(tag, wake)) +
    sumOver(pieces, (figure) => measureClash(coin, figure)) * RIM_WEIGHT
  );
}

function choosePlace(port: PortAnchor, tagScale: number, surroundings: Surroundings): PortLayout {
  let best = { stand: standPort(port, tagScale, FIRST_STAND), strain: Infinity };
  for (const stand of walkStands(port, tagScale)) {
    const strain = measureStrain(stand, surroundings, best.strain);
    if (strain < best.strain) best = { stand, strain };
    // Stryker disable next-line ConditionalExpression: equivalent mutant, no later stand can beat a strain of zero.
    if (strain === 0) break;
  }
  return best.stand;
}

// @FollowsBlueprint core-view-projection
export function standPorts(anchors: readonly PortAnchor[], room: PortRoom): PortLayout[] {
  const avoided = [
    ...room.landCentres.map(traceTile),
    ...anchors.flatMap((port) => port.corners.map(traceCornerDot)),
  ];
  const forbidden = [
    ...room.controls,
    ...room.landCentres.map((centre) => traceDisc(centre, room.tokenRadius)),
  ];
  const taken: Shape[] = [];
  const frame = traceFrame(room.frame);
  return anchors.map((port) => {
    const shores = room.keepsToItsTile ? [traceTile(port.sea)] : [];
    const surroundings = { frame, shores, forbidden, taken, avoided, pieces: room.pieces };
    const placed = choosePlace(port, room.tagScale, surroundings);
    taken.push(traceTag(placed), traceCoin(placed));
    return placed;
  });
}
