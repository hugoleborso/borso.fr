import type { PaintName } from '@site/styles/player-colours.utils';
import { HEX_RADIUS, type Point } from './board-geometry.core';
import { MARK } from './board-proportions.utils';
import { measureRise, SEEN_DEPTH } from './board-tilt.utils';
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

export type FigureSprite = RoadSprite | StandingSprite | BlockerSprite | 'port-ship';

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

export interface AtlasCell {
  readonly sheet: Point;
  readonly fromFoot: Point;
  readonly width: number;
  readonly height: number;
}

interface AtlasEntry {
  readonly trims: Trims;
  readonly body: AtlasCell;
  readonly shadow: AtlasCell;
}

export const BODY_SHEET: SheetSize = { width: 1734, height: 2196 };
export const SHADOW_SHEET: SheetSize = { width: 1556, height: 149 };

const BODY_PIXELS_PER_UNIT = 480;
const SHADOW_PIXELS_PER_UNIT = 160;
const HALF_TURN_DEGREES = 180;
const UPRIGHT_DEGREES = 90;
const HALF = 2;
const FIGURE_CLEARANCE = 0.04;

const ATLAS: Readonly<Record<FigureSprite, AtlasEntry>> = {
  'road-upright': {
    trims: { topLeft: 25, topRight: 25, bottomLeft: 25, bottomRight: 25 },
    body: { sheet: { x: 0, y: 0 }, fromFoot: { x: -35, y: -134 }, width: 70, height: 259 },
    shadow: { sheet: { x: 0, y: 0 }, fromFoot: { x: -23, y: -55 }, width: 66, height: 112 },
  },
  'road-falling': {
    trims: { topLeft: 26, topRight: 117, bottomLeft: 117, bottomRight: 26 },
    body: { sheet: { x: 0, y: 259 }, fromFoot: { x: -120, y: -89 }, width: 240, height: 169 },
    shadow: { sheet: { x: 66, y: 0 }, fromFoot: { x: -51, y: -40 }, width: 109, height: 83 },
  },
  'road-rising': {
    trims: { topLeft: 117, topRight: 26, bottomLeft: 26, bottomRight: 117 },
    body: { sheet: { x: 0, y: 428 }, fromFoot: { x: -120, y: -89 }, width: 240, height: 169 },
    shadow: { sheet: { x: 175, y: 0 }, fromFoot: { x: -51, y: -40 }, width: 110, height: 85 },
  },
  settlement: {
    trims: { topLeft: 79, topRight: 74, bottomLeft: 66, bottomRight: 69 },
    body: { sheet: { x: 0, y: 597 }, fromFoot: { x: -104, y: -125 }, width: 208, height: 205 },
    shadow: { sheet: { x: 285, y: 0 }, fromFoot: { x: -53, y: -59 }, width: 135, height: 118 },
  },
  city: {
    trims: { topLeft: 118, topRight: 58, bottomLeft: 60, bottomRight: 127 },
    body: { sheet: { x: 0, y: 802 }, fromFoot: { x: -149, y: -143 }, width: 289, height: 245 },
    shadow: { sheet: { x: 420, y: 0 }, fromFoot: { x: -59, y: -59 }, width: 155, height: 128 },
  },
  'walled-city': {
    trims: { topLeft: 79, topRight: 79, bottomLeft: 79, bottomRight: 80 },
    body: { sheet: { x: 0, y: 1047 }, fromFoot: { x: -136, y: -156 }, width: 272, height: 298 },
    shadow: { sheet: { x: 575, y: 0 }, fromFoot: { x: -56, y: -63 }, width: 150, height: 125 },
  },
  'active-defender': {
    trims: { topLeft: 69, topRight: 68, bottomLeft: 55, bottomRight: 56 },
    body: { sheet: { x: 0, y: 1345 }, fromFoot: { x: -90, y: -121 }, width: 179, height: 202 },
    shadow: { sheet: { x: 725, y: 0 }, fromFoot: { x: -47, y: -51 }, width: 138, height: 126 },
  },
  'idle-defender': {
    trims: { topLeft: 70, topRight: 53, bottomLeft: 45, bottomRight: 39 },
    body: { sheet: { x: 0, y: 1547 }, fromFoot: { x: -90, y: -116 }, width: 163, height: 192 },
    shadow: { sheet: { x: 863, y: 0 }, fromFoot: { x: -46, y: -49 }, width: 134, height: 123 },
  },
  ship: {
    trims: { topLeft: 61, topRight: 82, bottomLeft: 50, bottomRight: 50 },
    body: { sheet: { x: 0, y: 1739 }, fromFoot: { x: -106, y: -108 }, width: 212, height: 144 },
    shadow: { sheet: { x: 997, y: 0 }, fromFoot: { x: -54, y: -58 }, width: 141, height: 117 },
  },
  blocker: {
    trims: { topLeft: 51, topRight: 60, bottomLeft: 39, bottomRight: 63 },
    body: { sheet: { x: 0, y: 1883 }, fromFoot: { x: -57, y: -84 }, width: 139, height: 136 },
    shadow: { sheet: { x: 1138, y: 0 }, fromFoot: { x: -39, y: -44 }, width: 97, height: 97 },
  },
  pirate: {
    trims: { topLeft: 70, topRight: 48, bottomLeft: 77, bottomRight: 45 },
    body: { sheet: { x: 139, y: 1883 }, fromFoot: { x: -199, y: -110 }, width: 338, height: 142 },
    shadow: { sheet: { x: 1235, y: 0 }, fromFoot: { x: -76, y: -59 }, width: 168, height: 131 },
  },
  'port-ship': {
    trims: { topLeft: 30, topRight: 30, bottomLeft: 71, bottomRight: 57 },
    body: { sheet: { x: 477, y: 1883 }, fromFoot: { x: -125, y: -281 }, width: 246, height: 313 },
    shadow: { sheet: { x: 1403, y: 0 }, fromFoot: { x: -55, y: -104 }, width: 153, height: 149 },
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

interface CellPlace {
  readonly foot: Point;
  readonly pixelsPerUnit: number;
  readonly column: number;
}

export function cutCell(from: AtlasCell, { foot, pixelsPerUnit, column }: CellPlace): AtlasCut {
  return {
    x: foot.x + from.fromFoot.x / pixelsPerUnit,
    y: foot.y + from.fromFoot.y / pixelsPerUnit,
    width: from.width / pixelsPerUnit,
    height: from.height / pixelsPerUnit,
    viewBox: `${from.sheet.x + column * from.width} ${from.sheet.y} ${from.width} ${from.height}`,
  };
}

// @FollowsBlueprint core-lookup-table
export function cutFigureBody(
  sprite: FigureSprite,
  colour: PaintName | null,
  foot: Point,
  scale = 1,
): AtlasCut {
  return cutCell(ATLAS[sprite].body, {
    foot,
    pixelsPerUnit: BODY_PIXELS_PER_UNIT / scale,
    column: colour === null ? 0 : PAINT_COLUMNS[colour],
  });
}

export function frameFigures(
  figures: readonly { readonly sprite: FigureSprite; readonly at: Point }[],
): string {
  const cuts = figures.map(({ sprite, at }) => cutFigureBody(sprite, null, at));
  const left = Math.min(...cuts.map((cut) => cut.x));
  const top = Math.min(...cuts.map((cut) => cut.y));
  const width = Math.max(...cuts.map((cut) => cut.x + cut.width)) - left;
  const height = Math.max(...cuts.map((cut) => cut.y + cut.height)) - top;
  const side = Math.max(width / figures.length, height);
  const across = side * figures.length;
  return `${left - (across - width) / HALF} ${top - (side - height) / HALF} ${across} ${side}`;
}

export function cutFigureShadow(sprite: FigureSprite, foot: Point, scale = 1): AtlasCut {
  return cutCell(ATLAS[sprite].shadow, {
    foot,
    pixelsPerUnit: SHADOW_PIXELS_PER_UNIT / scale,
    column: 0,
  });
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
  const { radius, chosenSpread } = MARK.disc;
  const across = HEX_RADIUS * (radius[sprite] + (isChosen ? chosenSpread : 0));
  return { across, down: across * SEEN_DEPTH };
}

export function boxChosenDisc(sprite: StandingSprite): readonly Point[] {
  const { rim, thickness } = MARK.disc;
  const { across, down } = measureDisc(sprite, true);
  const line = (HEX_RADIUS * rim) / HALF;
  return [
    { x: -across - line, y: -down - line },
    { x: across + line, y: down + line + measureRise(HEX_RADIUS * thickness) },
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
