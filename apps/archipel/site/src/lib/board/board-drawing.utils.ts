import type { PortTrade } from '@domain/board/board.types';
import { GENERIC_PORT_RATE, RESOURCE_PORT_RATE } from '@domain/rules/trade-rate.core';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { HEX_RADIUS, listHexCorners, type Point } from './board-geometry.core';
import type { TileLook } from './board-layout.core';
import { MARK } from './board-proportions.utils';
import { SEEN_DEPTH } from './board-tilt.utils';

export interface GlyphSpot {
  readonly at: Point;
  readonly degrees: number;
}

const FULL_PERCENT = 100;
const DECIMALS = 3;
const HALF_TURN_DEGREES = 180;
const DEGREES_TO_RADIANS = Math.PI / HALF_TURN_DEGREES;
const HALF = 2;
const ORIGIN: Point = { x: 0, y: 0 };

const REACH = MARK.veil.reach;
const WHOLE_BOARD = `M${-REACH} ${-REACH}H${REACH}V${REACH}H${-REACH}Z`;

const GLYPH_LAYOUT = [
  { degrees: 270, reach: 0.5, tilt: 0 },
  { degrees: 30, reach: 0.56, tilt: 10 },
  { degrees: 150, reach: 0.56, tilt: -10 },
] as const;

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

export function formatAroundDiscs(centres: readonly Point[], radius: number): string {
  const size = roundForSvg(radius);
  const down = roundForSvg(radius * SEEN_DEPTH);
  const across = roundForSvg(radius * HALF);
  const discs = centres.map(
    (centre) =>
      `M${roundForSvg(centre.x - radius)} ${roundForSvg(centre.y)}a${size} ${down} 0 1 0 ${across} 0a${size} ${down} 0 1 0 ${-across} 0Z`,
  );
  return [WHOLE_BOARD, ...discs].join('');
}

const LOWER_RIGHT_CORNER = 2;
const LOWER_LEFT_CORNER = 4;

export interface SlabWalls {
  readonly left: string;
  readonly right: string;
}

export function formatWalls(corners: readonly Point[], drop: number): SlabWalls {
  const [right = ORIGIN, front = ORIGIN, left = ORIGIN] = corners.slice(LOWER_RIGHT_CORNER);
  const wall = (start: Point, end: Point) =>
    formatPoints([start, end, { x: end.x, y: end.y + drop }, { x: start.x, y: start.y + drop }]);
  return { left: wall(left, front), right: wall(front, right) };
}

export function formatLitEdges(corners: readonly Point[]): string {
  const [top, upperRight] = corners;
  const [lowerLeft, upperLeft] = corners.slice(LOWER_LEFT_CORNER);
  return formatPoints(
    [lowerLeft, upperLeft, top, upperRight].filter((corner) => corner !== undefined),
  );
}

export function formatDiscSide(centre: Point, radius: number, drop: number): string {
  const [size, down, fall] = [radius, radius * SEEN_DEPTH, drop].map(roundForSvg);
  const across = roundForSvg(radius * HALF);
  return `M${roundForSvg(centre.x - radius)} ${roundForSvg(centre.y)}v${fall}a${size} ${down} 0 0 0 ${across} 0v-${fall}Z`;
}

export function formatVeil(litTiles: readonly Point[]): string {
  return [WHOLE_BOARD, ...litTiles.map((centre) => `M${formatHex(centre, HEX_RADIUS)}Z`)].join('');
}

export function formatLift(centre: Point, lift: number, scale: number): string {
  const across = roundForSvg(centre.x * (1 - scale));
  const down = roundForSvg(centre.y * (1 - scale) - lift);
  return `translate(${across} ${down}) scale(${scale})`;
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

export function listGlyphSpots(radius: number): GlyphSpot[] {
  return GLYPH_LAYOUT.map(({ degrees, reach, tilt }) => ({
    at: {
      x: Math.cos(degrees * DEGREES_TO_RADIANS) * radius * reach,
      y: Math.sin(degrees * DEGREES_TO_RADIANS) * radius * reach,
    },
    degrees: tilt,
  }));
}

export function readPortRate(trade: PortTrade): number {
  return trade.kind === 'resource' ? RESOURCE_PORT_RATE : GENERIC_PORT_RATE;
}

export function readTileGradientId(look: TileLook): string {
  return `board-tile-${look}`;
}
