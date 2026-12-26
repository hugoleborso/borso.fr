import type { ElementSize } from '../../lib/element-size.core';
import type { SeriesColor } from '../../lib/series-color.types';
import { measureText } from './chart-labels.utils';

const HALF = 0.5;
const HOLE_SHARE = 0.58;
const TEXT_ROOM_SHARE = 1.7;
const FULL_TURN = Math.PI / HALF;
const ALMOST_A_TURN = 0.9999;
const TOTAL_SIZE_SHARE = 0.62;
const SMALLEST_TOTAL = 12;

export interface ChartShare {
  readonly key: string;
  readonly color: SeriesColor;
  readonly value: number;
}

interface PlacedShare {
  readonly key: string;
  readonly color: SeriesColor;
  readonly path: string;
}

interface SharesLayout {
  readonly shares: readonly PlacedShare[];
  readonly middle: { readonly x: number; readonly y: number };
  readonly totalSize: number | null;
}

// @FollowsBlueprint utils-geometry
export function layoutShares(
  shares: readonly ChartShare[],
  { width, height }: ElementSize,
  totalText: string,
): SharesLayout {
  const total = shares.reduce((sum, { value }) => sum + value, 0);
  const middle = { x: width * HALF, y: height * HALF };
  const outer = Math.max(1, Math.min(width, height) * HALF);
  const inner = outer * HOLE_SHARE;
  const placeSpot = (radius: number, turn: number): string => {
    const angle = (turn - HALF * HALF) * FULL_TURN;
    return `${middle.x + radius * Math.cos(angle)} ${middle.y + radius * Math.sin(angle)}`;
  };
  let start = 0;
  const placed = shares
    .filter(({ value }) => value > 0)
    .map(({ key, color, value }) => {
      const turn = Math.min(ALMOST_A_TURN, value / total);
      const end = start + turn;
      const sweep = turn > HALF ? 1 : 0;
      const path = [
        `M${placeSpot(outer, start)}`,
        `A${outer} ${outer} 0 ${sweep} 1 ${placeSpot(outer, end)}`,
        `L${placeSpot(inner, end)}`,
        `A${inner} ${inner} 0 ${sweep} 0 ${placeSpot(inner, start)}Z`,
      ].join('');
      start = end;
      return { key, color, path };
    });
  const totalSize = Math.floor(
    Math.min(inner * TOTAL_SIZE_SHARE, (inner * TEXT_ROOM_SHARE) / measureText(totalText, 1)),
  );
  return { shares: placed, middle, totalSize: totalSize < SMALLEST_TOTAL ? null : totalSize };
}
