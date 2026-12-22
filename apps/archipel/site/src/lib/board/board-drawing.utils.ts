import type { PortTrade } from '@domain/board/board.types';
import { GENERIC_PORT_RATE, RESOURCE_PORT_RATE } from '@domain/rules/trade-rate.core';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { HEX_RADIUS, listHexCorners, type Point } from './board-geometry.core';
import type { TileLook } from './board-layout.core';
import { MARK } from './board-proportions.utils';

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
  const across = roundForSvg(radius * HALF);
  const discs = centres.map(
    (centre) =>
      `M${roundForSvg(centre.x - radius)} ${roundForSvg(centre.y)}a${size} ${size} 0 1 0 ${across} 0a${size} ${size} 0 1 0 ${-across} 0Z`,
  );
  return [WHOLE_BOARD, ...discs].join('');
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

export function listGlyphSpots(centre: Point, radius: number): GlyphSpot[] {
  return GLYPH_LAYOUT.map(({ degrees, reach, tilt }) => ({
    at: {
      x: centre.x + Math.cos(degrees * DEGREES_TO_RADIANS) * radius * reach,
      y: centre.y + Math.sin(degrees * DEGREES_TO_RADIANS) * radius * reach,
    },
    degrees: tilt,
  }));
}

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
