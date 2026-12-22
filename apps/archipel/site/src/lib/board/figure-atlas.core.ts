import type { PaintName } from '@site/styles/player-colours.utils';
import { HEX_RADIUS, type Point } from './board-geometry.core';
import { MARK } from './board-proportions.utils';
import { type Shape, traceShape, traceTrimmedBox, type Trims } from './board-shape.utils';

export type RoadSprite = 'road-upright' | 'road-falling' | 'road-rising';

export type StandingSprite =
  | 'settlement'
  | 'city'
  | 'walled-city'
  | 'active-defender'
  | 'idle-defender'
  | 'ship';

export type BlockerSprite = 'blocker' | 'pirate';

export type FigureSprite = RoadSprite | StandingSprite | BlockerSprite;

export interface SheetSize {
  readonly width: number;
  readonly height: number;
}

export interface AtlasCut {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly viewBox: string;
}

interface AtlasCell {
  readonly sheet: Point;
  readonly fromFoot: Point;
  readonly width: number;
  readonly height: number;
}

interface AtlasEntry {
  readonly drop: number;
  readonly trims: Trims;
  readonly body: AtlasCell;
  readonly shadow: AtlasCell;
}

export const BODY_SHEET: SheetSize = { width: 1980, height: 2378 };
export const SHADOW_SHEET: SheetSize = { width: 1469, height: 153 };

const BODY_PIXELS_PER_UNIT = 480;
const SHADOW_PIXELS_PER_UNIT = 160;
const HALF_TURN_DEGREES = 180;
const UPRIGHT_DEGREES = 90;
const HALF = 2;
const FIGURE_CLEARANCE = 0.04;

const ATLAS: Readonly<Record<FigureSprite, AtlasEntry>> = {
  'road-upright': {
    drop: 0.02,
    trims: { topLeft: 28, topRight: 28, bottomLeft: 27, bottomRight: 27 },
    body: { sheet: { x: 0, y: 0 }, fromFoot: { x: -35, y: -151 }, width: 70, height: 286 },
    shadow: { sheet: { x: 0, y: 0 }, fromFoot: { x: -23, y: -60 }, width: 66, height: 118 },
  },
  'road-falling': {
    drop: 0.02,
    trims: { topLeft: 27, topRight: 126, bottomLeft: 126, bottomRight: 27 },
    body: { sheet: { x: 0, y: 286 }, fromFoot: { x: -120, y: -101 }, width: 240, height: 187 },
    shadow: { sheet: { x: 66, y: 0 }, fromFoot: { x: -51, y: -44 }, width: 109, height: 87 },
  },
  'road-rising': {
    drop: 0.02,
    trims: { topLeft: 126, topRight: 27, bottomLeft: 26, bottomRight: 124 },
    body: { sheet: { x: 0, y: 473 }, fromFoot: { x: -120, y: -101 }, width: 240, height: 186 },
    shadow: { sheet: { x: 175, y: 0 }, fromFoot: { x: -51, y: -44 }, width: 110, height: 87 },
  },
  settlement: {
    drop: 0.075,
    trims: { topLeft: 116, topRight: 84, bottomLeft: 73, bottomRight: 84 },
    body: { sheet: { x: 0, y: 659 }, fromFoot: { x: -114, y: -167 }, width: 228, height: 241 },
    shadow: { sheet: { x: 285, y: 0 }, fromFoot: { x: -55, y: -65 }, width: 144, height: 124 },
  },
  city: {
    drop: 0.095,
    trims: { topLeft: 190, topRight: 88, bottomLeft: 66, bottomRight: 125 },
    body: { sheet: { x: 0, y: 900 }, fromFoot: { x: -165, y: -220 }, width: 321, height: 315 },
    shadow: { sheet: { x: 429, y: 0 }, fromFoot: { x: -65, y: -83 }, width: 165, height: 153 },
  },
  'walled-city': {
    drop: 0.095,
    trims: { topLeft: 116, topRight: 102, bottomLeft: 84, bottomRight: 83 },
    body: { sheet: { x: 0, y: 1215 }, fromFoot: { x: -165, y: -211 }, width: 330, height: 359 },
    shadow: { sheet: { x: 594, y: 0 }, fromFoot: { x: -66, y: -80 }, width: 166, height: 147 },
  },
  'active-defender': {
    drop: 0.07,
    trims: { topLeft: 41, topRight: 68, bottomLeft: 53, bottomRight: 52 },
    body: { sheet: { x: 0, y: 1574 }, fromFoot: { x: -90, y: -156 }, width: 179, height: 225 },
    shadow: { sheet: { x: 760, y: 0 }, fromFoot: { x: -47, y: -63 }, width: 138, height: 130 },
  },
  'idle-defender': {
    drop: 0.07,
    trims: { topLeft: 40, topRight: 50, bottomLeft: 33, bottomRight: 36 },
    body: { sheet: { x: 0, y: 1799 }, fromFoot: { x: -90, y: -147 }, width: 162, height: 205 },
    shadow: { sheet: { x: 898, y: 0 }, fromFoot: { x: -48, y: -60 }, width: 136, height: 124 },
  },
  ship: {
    drop: 0.05,
    trims: { topLeft: 61, topRight: 108, bottomLeft: 36, bottomRight: 36 },
    body: { sheet: { x: 0, y: 2004 }, fromFoot: { x: -106, y: -152 }, width: 212, height: 169 },
    shadow: { sheet: { x: 1034, y: 0 }, fromFoot: { x: -52, y: -60 }, width: 140, height: 118 },
  },
  blocker: {
    drop: 0.07,
    trims: { topLeft: 73, topRight: 94, bottomLeft: 46, bottomRight: 80 },
    body: { sheet: { x: 0, y: 2173 }, fromFoot: { x: -75, y: -146 }, width: 184, height: 205 },
    shadow: { sheet: { x: 1174, y: 0 }, fromFoot: { x: -48, y: -59 }, width: 126, height: 118 },
  },
  pirate: {
    drop: 0.05,
    trims: { topLeft: 106, topRight: 93, bottomLeft: 92, bottomRight: 44 },
    body: { sheet: { x: 184, y: 2173 }, fromFoot: { x: -199, y: -174 }, width: 339, height: 193 },
    shadow: { sheet: { x: 1300, y: 0 }, fromFoot: { x: -75, y: -68 }, width: 169, height: 127 },
  },
};

const CORNER_SPRITES = [
  'settlement',
  'city',
  'walled-city',
  'active-defender',
  'idle-defender',
] as const;

const PAINT_COLUMNS: Readonly<Record<PaintName, number>> = {
  red: 0,
  blue: 1,
  orange: 2,
  white: 3,
  pink: 4,
  black: 5,
};

function cutCell(from: AtlasCell, foot: Point, pixelsPerUnit: number, column: number): AtlasCut {
  return {
    x: foot.x + from.fromFoot.x / pixelsPerUnit,
    y: foot.y + from.fromFoot.y / pixelsPerUnit,
    width: from.width / pixelsPerUnit,
    height: from.height / pixelsPerUnit,
    viewBox: `${from.sheet.x + column * from.width} ${from.sheet.y} ${from.width} ${from.height}`,
  };
}

function dropFoot(sprite: FigureSprite, spot: Point): Point {
  return { x: spot.x, y: spot.y + ATLAS[sprite].drop };
}

// @FollowsBlueprint core-lookup-table
export function cutFigureBody(
  sprite: FigureSprite,
  colour: PaintName | null,
  spot: Point,
): AtlasCut {
  return cutCell(
    ATLAS[sprite].body,
    dropFoot(sprite, spot),
    BODY_PIXELS_PER_UNIT,
    colour === null ? 0 : PAINT_COLUMNS[colour],
  );
}

export function cutFigureShadow(sprite: FigureSprite, spot: Point): AtlasCut {
  return cutCell(ATLAS[sprite].shadow, dropFoot(sprite, spot), SHADOW_PIXELS_PER_UNIT, 0);
}

export function outlineFigure(sprite: FigureSprite, spot: Point): Shape {
  const { x, y, width, height } = cutFigureBody(sprite, null, spot);
  const { topLeft, topRight, bottomLeft, bottomRight } = ATLAS[sprite].trims;
  return traceTrimmedBox(
    { centre: { x: x + width / HALF, y: y + height / HALF }, width, height },
    {
      topLeft: topLeft / BODY_PIXELS_PER_UNIT,
      topRight: topRight / BODY_PIXELS_PER_UNIT,
      bottomLeft: bottomLeft / BODY_PIXELS_PER_UNIT,
      bottomRight: bottomRight / BODY_PIXELS_PER_UNIT,
    },
  );
}

export function measureDisc(sprite: StandingSprite, isChosen: boolean) {
  const { radius, chosenSpread, flatten } = MARK.disc;
  const across = HEX_RADIUS * (radius[sprite] + (isChosen ? chosenSpread : 0));
  return { across, down: across * flatten };
}

export function boxChosenDisc(sprite: StandingSprite): readonly Point[] {
  const { drop, rim, thickness } = MARK.disc;
  const { across, down } = measureDisc(sprite, true);
  const line = (HEX_RADIUS * rim) / HALF;
  return [
    { x: -across - line, y: HEX_RADIUS * drop - down - line },
    { x: across + line, y: HEX_RADIUS * (drop + thickness) + down },
  ];
}

export function boxClearOf(sprite: StandingSprite): readonly Point[] {
  const { left, right, top, bottom } = outlineFigure(sprite, { x: 0, y: 0 });
  return [
    { x: left - FIGURE_CLEARANCE, y: top - FIGURE_CLEARANCE },
    { x: right + FIGURE_CLEARANCE, y: bottom + FIGURE_CLEARANCE },
  ];
}

export function measureFigureReach(): Pick<Shape, 'left' | 'right' | 'top' | 'bottom'> {
  return traceShape([
    ...CORNER_SPRITES.flatMap(boxClearOf),
    ...CORNER_SPRITES.flatMap(boxChosenDisc),
  ]);
}

export function readRoadSprite(degrees: number): RoadSprite {
  const turn = (Math.round(degrees) + HALF_TURN_DEGREES) % HALF_TURN_DEGREES;
  if (turn < UPRIGHT_DEGREES) return 'road-falling';
  return turn > UPRIGHT_DEGREES ? 'road-rising' : 'road-upright';
}
