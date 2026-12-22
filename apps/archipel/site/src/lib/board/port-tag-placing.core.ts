import type { PortTrade } from '@domain/board/board.types';
import { HEX_RADIUS, listEvenSteps, measureDistance, type Point } from './board-geometry.core';
import type { Bounds } from './board-layout.core';
import { measureGap, measureOverlap, type TagBox } from './figure-box.utils';

const COIN_RADIUS_IN_RADII = 0.27;
const TAG_HEIGHT_IN_RADII = 0.36;
const GENERIC_TAG_WIDTH_IN_RADII = 0.6;
const RESOURCE_TAG_WIDTH_IN_RADII = 0.9;
const TAG_GAP_IN_RADII = 0.1;
const LAND_SIDE = 0.8;
const LAND_SHARE_ALLOWED = 0.25;
const HALF = 2;

export const PORT_COIN_RADIUS = COIN_RADIUS_IN_RADII * HEX_RADIUS;
export const PORT_TAG_HEIGHT = TAG_HEIGHT_IN_RADII * HEX_RADIUS;

const STEPS_FROM_MIDDLE = 4;
const ALONG_A_SIDE = listEvenSteps(STEPS_FROM_MIDDLE);
const RING_OF = { first: 1, near: 1.15, next: 1.3, middle: 1.6, wide: 2, wider: 2.5, widest: 3 };
const RINGS = Object.values(RING_OF);
const AWAY_WORTH_A_TILE = 0.5;
const BESIDE_IN_GAPS = 1.05;

// @FollowsBlueprint utils-geometry
export function measurePortTagWidth(trade: PortTrade): number {
  const widthInRadii =
    trade.kind === 'resource' ? RESOURCE_TAG_WIDTH_IN_RADII : GENERIC_TAG_WIDTH_IN_RADII;
  return widthInRadii * HEX_RADIUS;
}

export function isTagInside(box: TagBox, bounds: Bounds): boolean {
  return (
    box.centre.x - box.width / HALF >= bounds.left &&
    box.centre.x + box.width / HALF <= bounds.left + bounds.width &&
    box.centre.y - box.height / HALF >= bounds.top &&
    box.centre.y + box.height / HALF <= bounds.top + bounds.height
  );
}

export function keepInside(point: Point, bounds: Bounds, inset: number): Point {
  return {
    x: Math.min(Math.max(point.x, bounds.left + inset), bounds.left + bounds.width - inset),
    y: Math.min(Math.max(point.y, bounds.top + inset), bounds.top + bounds.height - inset),
  };
}

export function boxCoin(coin: Point): TagBox {
  return { centre: coin, width: PORT_COIN_RADIUS * HALF, height: PORT_COIN_RADIUS * HALF };
}

function measureClearance(centre: Point, landCentres: readonly Point[]): number {
  return Math.min(...landCentres.map((land) => measureDistance(centre, land)));
}

export interface TagRequest {
  readonly coin: Point;
  readonly width: number;
  readonly height?: number;
  readonly bounds: Bounds;
  readonly landCentres: readonly Point[];
  readonly taken: readonly TagBox[];
  readonly numbers?: readonly TagBox[];
  readonly coins?: readonly Point[];
}

function measureCovered(box: TagBox, others: readonly TagBox[]): number {
  return others.reduce((total, other) => total + measureOverlap(box, other), 0);
}

function boxLand(landCentres: readonly Point[]): TagBox[] {
  return landCentres.map((centre) => ({ centre, width: LAND_SIDE, height: LAND_SIDE }));
}

function listSpotsAround(coin: Point, reach: Point): Point[] {
  return RINGS.flatMap((ring) =>
    ALONG_A_SIDE.flatMap((along) => [
      { x: along, y: 1 },
      { x: along, y: -1 },
      { x: 1, y: along },
      { x: -1, y: along },
    ]).map((step) => ({
      x: coin.x + reach.x * ring * step.x,
      y: coin.y + reach.y * ring * step.y,
    })),
  );
}

export function isMostlyAtSea(box: TagBox, landCentres: readonly Point[]): boolean {
  return measureCovered(box, boxLand(landCentres)) <= box.width * box.height * LAND_SHARE_ALLOWED;
}

interface RatedSpot {
  readonly centre: Point;
  readonly onNumbers: number;
  readonly onTaken: number;
  readonly closerCoins: number;
  readonly strain: number;
}

function isBetterSpot(spot: RatedSpot, best: RatedSpot): boolean {
  const order =
    spot.onNumbers - best.onNumbers ||
    spot.onTaken - best.onTaken ||
    spot.closerCoins - best.closerCoins ||
    spot.strain - best.strain;
  return order < 0;
}

export function placePortTag(request: TagRequest): Point {
  const { coin, width, bounds, landCentres, taken } = request;
  const { height = PORT_TAG_HEIGHT, numbers = [], coins } = request;
  const gap = PORT_COIN_RADIUS + TAG_GAP_IN_RADII * HEX_RADIUS;
  const reach = { x: gap + width / HALF, y: gap + height / HALF };
  const land = boxLand(landCentres);
  const boxAt = (centre: Point): TagBox => ({ centre, width, height });
  const slideInside = (spot: Point): Point => ({
    x: keepInside(spot, bounds, width / HALF).x,
    y: keepInside(spot, bounds, height / HALF).y,
  });
  const rate = (centre: Point): RatedSpot => {
    const box = boxAt(centre);
    return {
      centre,
      onNumbers: measureCovered(box, numbers),
      onTaken: measureCovered(box, taken),
      closerCoins:
        coins?.filter((other) => measureGap(box, other) < measureGap(box, coin)).length ?? 0,
      strain:
        measureCovered(box, land) / (width * height) +
        Math.max(0, measureGap(box, coin) - gap * BESIDE_IN_GAPS) / AWAY_WORTH_A_TILE,
    };
  };
  const across = slideInside(coin).x;
  const below = { x: across, y: coin.y + reach.y };
  const sides = [
    below,
    { x: across, y: coin.y - reach.y },
    { x: coin.x + reach.x, y: coin.y },
    { x: coin.x - reach.x, y: coin.y },
  ]
    .filter((side) => isTagInside(boxAt(side), bounds))
    .toSorted(
      (left, right) => measureClearance(right, landCentres) - measureClearance(left, landCentres),
    );
  const around = listSpotsAround(coin, reach).map(slideInside);
  return [...sides, ...around]
    .map(rate)
    .reduce((best, spot) => (isBetterSpot(spot, best) ? spot : best)).centre;
}
