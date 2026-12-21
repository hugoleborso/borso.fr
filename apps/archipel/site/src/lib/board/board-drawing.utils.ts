import type { PortTrade } from '@domain/board/board.types';
import type { BuildingKind } from '@domain/game-state.types';
import { GENERIC_PORT_RATE, RESOURCE_PORT_RATE } from '@domain/rules/trade-rate.core';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { listHexCorners, type Point } from './board-geometry.core';
import type { TileLook } from './board-layout.core';

export type UnitPoint = Point;

export interface BuildingFace {
  readonly points: readonly UnitPoint[];
  readonly tone: number;
}

export interface BuildingDrawing {
  readonly faces: readonly BuildingFace[];
  readonly shadow: readonly UnitPoint[];
}

export interface GlyphSpot {
  readonly at: Point;
  readonly degrees: number;
}

const FULL_PERCENT = 100;
const DECIMALS = 3;
const HALF_TURN_DEGREES = 180;
const DEGREES_TO_RADIANS = Math.PI / HALF_TURN_DEGREES;
const HALF = 2;
const WAKE_START_SHARE = 0.06;
const WAKE_BEND_IN_RADII = 0.1;

const GLYPH_LAYOUT = [
  { degrees: 270, reach: 0.5, tilt: 0 },
  { degrees: 30, reach: 0.56, tilt: 10 },
  { degrees: 150, reach: 0.56, tilt: -10 },
] as const;

const SETTLEMENT_LIFT = 0.28;
const CITY_LIFT = 0.3;
const SETTLEMENT_DEPTH: UnitPoint = { x: 0.08, y: -0.86 };
const HALL_DEPTH: UnitPoint = { x: 0.08, y: -0.7 };
const TOWER_DEPTH: UnitPoint = { x: 0.08, y: -0.6 };
const TOWER_LEFT = 0;
const TOWER_RIGHT = 0.72;
const TOWER_BASE = 0.52;
const TOWER_TOP = -0.22;
const SPIRE_RISE = 0.5;

const TONE_RIGHT_WALL = -0.42;
const TONE_LEFT_ROOF = 0.24;
const TONE_RIGHT_ROOF = 0.04;
const TONE_FRONT = -0.28;
const TONE_SPIRE_BACK = 0.3;
const TONE_SPIRE_RIGHT = -0.1;
const TONE_SPIRE_FRONT = 0.08;

const SETTLEMENT_SHADOW: readonly UnitPoint[] = [
  { x: -0.66, y: 0.5 },
  { x: 0.66, y: 0.5 },
  { x: 0.74, y: -0.38 },
  { x: 0.74, y: -0.6 },
  { x: 0.08, y: -0.98 },
  { x: -0.58, y: -0.6 },
  { x: -0.66, y: -0.12 },
];

const CITY_SHADOW: readonly UnitPoint[] = [
  { x: -1, y: 0.52 },
  { x: 0.72, y: 0.52 },
  { x: 0.8, y: -0.82 },
  { x: 0.4, y: -1.4 },
  { x: 0, y: -0.8 },
  { x: -0.4, y: -0.75 },
  { x: -0.92, y: -0.5 },
  { x: -1, y: -0.1 },
];

const GLYPH_OF_LOOK: Readonly<Record<Exclude<TileLook, 'sea' | 'hidden'>, IconConcept>> = {
  wood: 'resource.wood',
  brick: 'resource.brick',
  wheat: 'resource.wheat',
  wool: 'resource.wool',
  ore: 'resource.ore',
  desert: 'marker.desert',
  gold: 'marker.gold-field',
};

// @FollowsBlueprint utils-geometry
export function roundForSvg(value: number): number {
  return Number(value.toFixed(DECIMALS));
}

export function formatPoints(points: readonly Point[]): string {
  return points.map((point) => `${roundForSvg(point.x)},${roundForSvg(point.y)}`).join(' ');
}

export function formatHex(centre: Point, radius: number): string {
  return formatPoints(listHexCorners(centre, radius));
}

export function placeUnitPoints(points: readonly UnitPoint[], origin: Point, size: number): string {
  return formatPoints(
    points.map((point) => ({ x: origin.x + point.x * size, y: origin.y + point.y * size })),
  );
}

export function toneColour(colour: string, amount: number): string {
  const share = roundForSvg(Math.abs(amount) * FULL_PERCENT);
  const towards = amount < 0 ? 'black' : 'white';
  return `color-mix(in srgb, ${colour}, ${towards} ${share}%)`;
}

export function readGlyphConcept(look: TileLook): IconConcept | null {
  const isPainted = look !== 'sea' && look !== 'hidden';
  return isPainted ? GLYPH_OF_LOOK[look] : null;
}

export function listGlyphSpots(centre: Point, radius: number): GlyphSpot[] {
  return GLYPH_LAYOUT.map(({ degrees, reach, tilt }) => ({
    at: {
      x: centre.x + Math.cos(degrees * DEGREES_TO_RADIANS) * radius * reach,
      y: centre.y + Math.sin(degrees * DEGREES_TO_RADIANS) * radius * reach,
    },
    degrees: tilt,
  }));
}

function shiftAll(points: readonly UnitPoint[], lift: number): UnitPoint[] {
  return points.map((point) => ({ x: point.x, y: point.y + lift }));
}

function addDepth(point: UnitPoint, depth: UnitPoint): UnitPoint {
  return { x: point.x + depth.x, y: point.y + depth.y };
}

interface HouseShape {
  readonly left: number;
  readonly right: number;
  readonly base: number;
  readonly wall: number;
  readonly roof: number;
  readonly depth: UnitPoint;
}

function describeHouse(shape: HouseShape): BuildingFace[] {
  const top = shape.base - shape.wall;
  const bottomLeft = { x: shape.left, y: shape.base };
  const topLeft = { x: shape.left, y: top };
  const apex = { x: (shape.left + shape.right) / HALF, y: top - shape.roof };
  const topRight = { x: shape.right, y: top };
  const bottomRight = { x: shape.right, y: shape.base };
  const behind = (point: UnitPoint): UnitPoint => addDepth(point, shape.depth);
  return [
    {
      points: [topRight, bottomRight, behind(bottomRight), behind(topRight)],
      tone: TONE_RIGHT_WALL,
    },
    { points: [topLeft, apex, behind(apex), behind(topLeft)], tone: TONE_LEFT_ROOF },
    { points: [apex, topRight, behind(topRight), behind(apex)], tone: TONE_RIGHT_ROOF },
    { points: [bottomLeft, topLeft, apex, topRight, bottomRight], tone: TONE_FRONT },
  ];
}

function describeTower(): BuildingFace[] {
  const nearLeft = { x: TOWER_LEFT, y: TOWER_TOP };
  const nearRight = { x: TOWER_RIGHT, y: TOWER_TOP };
  const farRight = addDepth(nearRight, TOWER_DEPTH);
  const farLeft = addDepth(nearLeft, TOWER_DEPTH);
  const footLeft = { x: TOWER_LEFT, y: TOWER_BASE };
  const footRight = { x: TOWER_RIGHT, y: TOWER_BASE };
  const apex = {
    x: (TOWER_LEFT + TOWER_RIGHT) / HALF + TOWER_DEPTH.x / HALF,
    y: TOWER_TOP + TOWER_DEPTH.y / HALF - SPIRE_RISE,
  };
  return [
    {
      points: [footRight, nearRight, farRight, addDepth(footRight, TOWER_DEPTH)],
      tone: TONE_RIGHT_WALL,
    },
    { points: [footLeft, nearLeft, nearRight, footRight], tone: TONE_FRONT },
    { points: [farLeft, farRight, apex], tone: TONE_SPIRE_BACK },
    { points: [nearLeft, farLeft, apex], tone: TONE_LEFT_ROOF },
    { points: [nearRight, farRight, apex], tone: TONE_SPIRE_RIGHT },
    { points: [nearLeft, nearRight, apex], tone: TONE_SPIRE_FRONT },
  ];
}

const SETTLEMENT_HOUSE: HouseShape = {
  left: -0.66,
  right: 0.66,
  base: 0.5,
  wall: 0.28,
  roof: 0.34,
  depth: SETTLEMENT_DEPTH,
};

const CITY_HALL: HouseShape = {
  left: -1,
  right: 0,
  base: 0.52,
  wall: 0.2,
  roof: 0.24,
  depth: HALL_DEPTH,
};

function liftDrawing(
  faces: readonly BuildingFace[],
  shadow: readonly UnitPoint[],
  lift: number,
): BuildingDrawing {
  return {
    faces: faces.map((face) => ({ ...face, points: shiftAll(face.points, lift) })),
    shadow: shiftAll(shadow, lift),
  };
}

export function describeBuilding(kind: BuildingKind): BuildingDrawing {
  return kind === 'settlement'
    ? liftDrawing(describeHouse(SETTLEMENT_HOUSE), SETTLEMENT_SHADOW, SETTLEMENT_LIFT)
    : liftDrawing([...describeHouse(CITY_HALL), ...describeTower()], CITY_SHADOW, CITY_LIFT);
}

export interface PathStep {
  readonly command: 'M' | 'Q' | 'L';
  readonly points: readonly UnitPoint[];
}

const SHIP_HULL_STEPS: readonly PathStep[] = [
  { command: 'M', points: [{ x: -1, y: 0 }] },
  {
    command: 'Q',
    points: [
      { x: -0.55, y: -0.42 },
      { x: 0.45, y: -0.34 },
    ],
  },
  { command: 'L', points: [{ x: 1.02, y: 0 }] },
  { command: 'L', points: [{ x: 0.45, y: 0.34 }] },
  {
    command: 'Q',
    points: [
      { x: -0.55, y: 0.42 },
      { x: -1, y: 0 },
    ],
  },
];

const SHIP_DECK_STEPS: readonly PathStep[] = [
  { command: 'M', points: [{ x: -0.74, y: 0 }] },
  {
    command: 'Q',
    points: [
      { x: -0.4, y: -0.24 },
      { x: 0.4, y: -0.2 },
    ],
  },
  { command: 'L', points: [{ x: 0.72, y: 0 }] },
  { command: 'L', points: [{ x: 0.4, y: 0.2 }] },
  {
    command: 'Q',
    points: [
      { x: -0.4, y: 0.24 },
      { x: -0.74, y: 0 },
    ],
  },
];

export function formatPath(steps: readonly PathStep[], size: number, shift: Point): string {
  const place = (point: UnitPoint): string =>
    `${roundForSvg(point.x * size + shift.x)} ${roundForSvg(point.y * size + shift.y)}`;
  return `${steps.map((step) => `${step.command}${step.points.map(place).join(' ')}`).join(' ')} Z`;
}

export function describeShipHull(size: number, shift: Point): string {
  return formatPath(SHIP_HULL_STEPS, size, shift);
}

export function describeShipDeck(size: number): string {
  return formatPath(SHIP_DECK_STEPS, size, { x: 0, y: 0 });
}

export const SHIP_SAIL: readonly UnitPoint[] = [
  { x: 0.02, y: -0.06 },
  { x: -0.36, y: -0.86 },
  { x: 0.5, y: -0.66 },
];

export function describeWake(
  coin: Point,
  corner: Point,
  outward: Point,
  bend: { readonly side: 1 | -1; readonly radius: number },
): string {
  const start = {
    x: coin.x + (corner.x - coin.x) * WAKE_START_SHARE,
    y: coin.y + (corner.y - coin.y) * WAKE_START_SHARE,
  };
  const reach = bend.radius * WAKE_BEND_IN_RADII;
  const offset = bend.side === 1 ? reach : -reach;
  const control = {
    x: (corner.x + coin.x) / HALF + outward.y * offset,
    y: (corner.y + coin.y) / HALF - outward.x * offset,
  };
  const format = (point: Point): string => `${roundForSvg(point.x)} ${roundForSvg(point.y)}`;
  return `M${format(start)} Q${format(control)} ${format(corner)}`;
}

export function readPortLook(trade: PortTrade): TileLook | null {
  return trade.kind === 'resource' ? trade.resource : null;
}

export function readPortRate(trade: PortTrade): number {
  return trade.kind === 'resource' ? RESOURCE_PORT_RATE : GENERIC_PORT_RATE;
}

export function readTileGradientId(look: TileLook): string {
  return `board-tile-${look}`;
}

export const BLOCKER_BODY_STEPS: readonly PathStep[] = [
  { command: 'M', points: [{ x: -0.62, y: 0.86 }] },
  {
    command: 'Q',
    points: [
      { x: -0.5, y: -0.1 },
      { x: -0.18, y: -0.28 },
    ],
  },
  { command: 'L', points: [{ x: 0.18, y: -0.28 }] },
  {
    command: 'Q',
    points: [
      { x: 0.5, y: -0.1 },
      { x: 0.62, y: 0.86 },
    ],
  },
];
