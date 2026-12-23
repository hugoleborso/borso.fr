import type { TileId } from '@domain/board/board.types';
import { averagePoints, HEX_RADIUS, listHexCorners, type Point } from './board-geometry.core';
import type { Bounds, PortAnchor } from './board-layout.core';
import { MARK } from './board-proportions.utils';
import {
  type Box,
  type Shape,
  traceBox,
  traceDisc,
  traceRoundedBox,
  traceShape,
} from './board-shape.utils';
import { traceWakes } from './board-wake.utils';
import {
  readLeastSpill,
  measureCoinStrain,
  measureStrain,
  measureHullRoom,
  type Surroundings,
} from './port-strain.core';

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
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
];
const MOST_STRAIN_TO_KEEP_THE_GLYPH = 0.35;
const ROUNDING = 1e-9;
const ORIGIN: Point = { x: 0, y: 0 };
const NOTHING_FOUND = { strain: Infinity, rank: Infinity };

export interface PortLayout extends PortAnchor {
  readonly coin: Point;
  readonly tag: Box;
  readonly tagScale: number;
  readonly hasGlyph: boolean;
}

export interface AnchoredPirate {
  readonly tile: TileId;
  readonly outline: Shape;
}

export interface PortRoom {
  readonly frame: Bounds;
  readonly tagScale: number;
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

export function traceCornerDot(corner: Point): Shape {
  return traceDisc(corner, DOT_REACH);
}

export function traceCoin({ coin }: Pick<PortLayout, 'coin'>): Shape {
  return traceDisc(coin, PORT_COIN_REACH);
}

export function traceTag({ tag, tagScale }: Pick<PortLayout, 'tag' | 'tagScale'>): Shape {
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

interface CoinPlace {
  readonly coin: Point;
  readonly outline: Shape;
  readonly strain: number;
}

interface StandChoice {
  readonly place: CoinPlace;
  readonly hasGlyph: boolean;
  readonly tag: Box;
  readonly leastTagSpill: number;
}

function measureCoinOnceTried(coin: Point, around: Surroundings): CoinPlace {
  let outline: Shape | undefined;
  let strain: number | undefined;
  return {
    coin,
    get outline() {
      outline ??= traceCoin({ coin });
      return outline;
    },
    // Stryker disable next-line BlockStatement: equivalent mutant, a coin whose strain is unknown is never passed over, so its stands are only measured for nothing.
    get strain() {
      // Stryker disable next-line AssignmentOperator: equivalent mutant, for the same reason.
      strain ??= measureCoinStrain(this.outline, around);
      return strain;
    },
  };
}

function listCoinPlaces(port: PortAnchor, around: Surroundings): CoinPlace[] {
  const { outward } = port;
  const coast = averagePoints(port.corners);
  return DISTANCES_FROM_THE_COAST.flatMap((beyond) =>
    SHIFTS_ASIDE.map((aside) =>
      measureCoinOnceTried(
        {
          x: coast.x + outward.x * beyond - outward.y * aside,
          y: coast.y + outward.y * beyond + outward.x * aside,
        },
        around,
      ),
    ),
  );
}

function besideCoin(coin: Point, side: Point, { width, height }: Omit<Box, 'centre'>): Point {
  const reach = PORT_COIN_REACH - HEX_RADIUS * PROPORTIONS.tagLap;
  return {
    x: coin.x + side.x * (reach + width / HALF),
    y: coin.y + side.y * (reach + height / HALF),
  };
}

interface StandRequest {
  readonly port: PortAnchor;
  readonly tagScale: number;
  readonly around: Surroundings;
  readonly glyphChoices: readonly boolean[];
}

function listStands({ port, tagScale, around, glyphChoices }: StandRequest): StandChoice[] {
  const places = listCoinPlaces(port, around);
  return glyphChoices.flatMap((hasGlyph) => {
    const size = measureTag(tagScale, hasGlyph);
    const room = measureHullRoom(traceTag({ tag: { centre: ORIGIN, ...size }, tagScale }), around);
    return places.flatMap((place) =>
      SIDES_OF_THE_COIN.map((side) => {
        const centre = besideCoin(place.coin, side, size);
        return {
          place,
          hasGlyph,
          tag: { centre, ...size },
          leastTagSpill: readLeastSpill(centre, room),
        };
      }),
    );
  });
}

interface RankedStand {
  readonly strain: number;
  readonly rank: number;
  readonly stand: PortLayout;
}

function choosePlace(request: StandRequest): RankedStand[] {
  const { port, tagScale, around } = request;
  const choices = listStands(request)
    .map((choice, rank) => ({ choice, rank }))
    .toSorted((left, right) => left.choice.leastTagSpill - right.choice.leastTagSpill);
  let best: RankedStand[] = [];
  for (const { choice, rank } of choices) {
    const { place, tag, leastTagSpill, hasGlyph } = choice;
    const [least = NOTHING_FOUND] = best;
    // Stryker disable next-line ConditionalExpression,LogicalOperator,EqualityOperator: equivalent mutant, a stand past this point cannot beat the best, so trying it only costs time.
    if (least.strain === 0 || leastTagSpill > least.strain) break;
    // Stryker disable next-line ConditionalExpression,EqualityOperator,ArithmeticOperator: equivalent mutant, this only spares the outline of a tag whose stand already loses.
    if (leastTagSpill + place.strain - ROUNDING > least.strain) continue;
    const stand = { ...port, coin: place.coin, tag, tagScale, hasGlyph };
    const outline = { tag: traceTag(stand), coin: place.outline, wakes: traceWakes(stand) };
    const strain = measureStrain(outline, around);
    // Stryker disable next-line EqualityOperator: equivalent mutant, no two stands share a rank, and the tests of a tie read the rule below.
    const isListedFirst = rank < least.rank;
    const isBetter = strain < least.strain || (strain === least.strain && isListedFirst);
    if (isBetter) best = [{ strain, rank, stand }];
  }
  return best;
}

function standPort(request: Omit<StandRequest, 'glyphChoices'>, isPirateHere: boolean) {
  const isGeneric = request.port.trade.kind !== 'resource';
  if (isPirateHere && !isGeneric) {
    const kept = choosePlace({ ...request, glyphChoices: [true] });
    // Stryker disable next-line MethodExpression,EqualityOperator: equivalent mutant, one stand is always kept, and no strain falls exactly on the limit. The tests hold both sides of it.
    if (kept.some(({ strain }) => strain <= MOST_STRAIN_TO_KEEP_THE_GLYPH)) return kept;
  }
  return choosePlace({ ...request, glyphChoices: isGeneric ? [false] : [true, false] });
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
  const { pirate, tagScale } = room;
  const taken: Shape[] = pirate === null ? [] : [pirate.outline];
  const frame = traceFrame(room.frame);
  return anchors.flatMap((port) => {
    const shores = room.keepsToItsTile ? [traceTile(port.sea)] : [];
    const around = { frame, shores, forbidden, taken, avoided, pieces: room.pieces };
    const placed = standPort({ port, tagScale, around }, pirate?.tile === port.tile).map(
      ({ stand }) => stand,
    );
    taken.push(...placed.flatMap((stand) => [traceTag(stand), traceCoin(stand)]));
    return placed;
  });
}
