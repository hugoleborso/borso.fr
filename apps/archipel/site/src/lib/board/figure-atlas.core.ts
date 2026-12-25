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

interface AtlasCell {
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

export const BODY_SHEET: SheetSize = { width: 1740, height: 2184 };
export const SHADOW_SHEET: SheetSize = { width: 1562, height: 147 };

const BODY_PIXELS_PER_UNIT = 480;
const SHADOW_PIXELS_PER_UNIT = 160;
const HALF_TURN_DEGREES = 180;
const UPRIGHT_DEGREES = 90;
const HALF = 2;
const FIGURE_CLEARANCE = 0.04;

const ATLAS: Readonly<Record<FigureSprite, AtlasEntry>> = {
  'road-upright': {
    trims: { topLeft: 26, topRight: 26, bottomLeft: 24, bottomRight: 24 },
    body: { sheet: { x: 0, y: 0 }, fromFoot: { x: -35, y: -124 }, width: 70, height: 231 },
    shadow: { sheet: { x: 0, y: 0 }, fromFoot: { x: -23, y: -52 }, width: 66, height: 102 },
  },
  'road-falling': {
    trims: { topLeft: 26, topRight: 103, bottomLeft: 101, bottomRight: 24 },
    body: { sheet: { x: 0, y: 231 }, fromFoot: { x: -120, y: -85 }, width: 240, height: 153 },
    shadow: { sheet: { x: 66, y: 0 }, fromFoot: { x: -51, y: -39 }, width: 109, height: 76 },
  },
  'road-rising': {
    trims: { topLeft: 103, topRight: 26, bottomLeft: 24, bottomRight: 101 },
    body: { sheet: { x: 0, y: 384 }, fromFoot: { x: -120, y: -85 }, width: 240, height: 153 },
    shadow: { sheet: { x: 175, y: 0 }, fromFoot: { x: -51, y: -39 }, width: 110, height: 77 },
  },
  settlement: {
    trims: { topLeft: 105, topRight: 77, bottomLeft: 66, bottomRight: 77 },
    body: { sheet: { x: 0, y: 537 }, fromFoot: { x: -104, y: -151 }, width: 208, height: 218 },
    shadow: { sheet: { x: 285, y: 0 }, fromFoot: { x: -53, y: -60 }, width: 135, height: 119 },
  },
  city: {
    trims: { topLeft: 132, topRight: 60, bottomLeft: 61, bottomRight: 114 },
    body: { sheet: { x: 0, y: 755 }, fromFoot: { x: -149, y: -159 }, width: 290, height: 246 },
    shadow: { sheet: { x: 420, y: 0 }, fromFoot: { x: -60, y: -63 }, width: 157, height: 122 },
  },
  'walled-city': {
    trims: { topLeft: 72, topRight: 66, bottomLeft: 70, bottomRight: 70 },
    body: { sheet: { x: 0, y: 1001 }, fromFoot: { x: -136, y: -150 }, width: 272, height: 271 },
    shadow: { sheet: { x: 577, y: 0 }, fromFoot: { x: -56, y: -61 }, width: 150, height: 120 },
  },
  'active-defender': {
    trims: { topLeft: 41, topRight: 68, bottomLeft: 53, bottomRight: 52 },
    body: { sheet: { x: 0, y: 1272 }, fromFoot: { x: -90, y: -156 }, width: 179, height: 225 },
    shadow: { sheet: { x: 727, y: 0 }, fromFoot: { x: -48, y: -63 }, width: 139, height: 130 },
  },
  'idle-defender': {
    trims: { topLeft: 40, topRight: 50, bottomLeft: 33, bottomRight: 36 },
    body: { sheet: { x: 0, y: 1497 }, fromFoot: { x: -90, y: -147 }, width: 162, height: 205 },
    shadow: { sheet: { x: 866, y: 0 }, fromFoot: { x: -48, y: -60 }, width: 136, height: 124 },
  },
  ship: {
    trims: { topLeft: 61, topRight: 108, bottomLeft: 36, bottomRight: 36 },
    body: { sheet: { x: 0, y: 1702 }, fromFoot: { x: -106, y: -152 }, width: 212, height: 169 },
    shadow: { sheet: { x: 1002, y: 0 }, fromFoot: { x: -53, y: -60 }, width: 141, height: 119 },
  },
  blocker: {
    trims: { topLeft: 57, topRight: 72, bottomLeft: 37, bottomRight: 62 },
    body: { sheet: { x: 0, y: 1871 }, fromFoot: { x: -57, y: -109 }, width: 139, height: 154 },
    shadow: { sheet: { x: 1143, y: 0 }, fromFoot: { x: -39, y: -46 }, width: 97, height: 93 },
  },
  pirate: {
    trims: { topLeft: 106, topRight: 93, bottomLeft: 90, bottomRight: 44 },
    body: { sheet: { x: 139, y: 1871 }, fromFoot: { x: -198, y: -175 }, width: 338, height: 194 },
    shadow: { sheet: { x: 1240, y: 0 }, fromFoot: { x: -75, y: -68 }, width: 169, height: 128 },
  },
  'port-ship': {
    trims: { topLeft: 30, topRight: 30, bottomLeft: 63, bottomRight: 55 },
    body: { sheet: { x: 477, y: 1871 }, fromFoot: { x: -125, y: -281 }, width: 246, height: 313 },
    shadow: { sheet: { x: 1409, y: 0 }, fromFoot: { x: -54, y: -104 }, width: 153, height: 147 },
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

function cutCell(from: AtlasCell, { foot, pixelsPerUnit, column }: CellPlace): AtlasCut {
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
