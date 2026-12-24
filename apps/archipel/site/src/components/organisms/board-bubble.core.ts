import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import type { Bounds } from '@site/lib/board/board-layout.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { BoardAddress } from '@site/lib/board/board-targets.core';
import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import { boardToViewport, computeFit, type Viewport } from './board-viewport.core';

export interface BubbleBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export const BUBBLE_PIXELS = { button: 44, gap: 8, padding: 8, margin: 6, clearance: 26 } as const;
const HALF = 2;
const { lift, scale } = MARK.lampTile;

export const LIFTED_TILE = {
  up: HEX_RADIUS * (scale * SEEN_DEPTH + lift),
  down: HEX_RADIUS * SEEN_DEPTH,
  side: scale / HALF,
} as const;

type SpotReach = Readonly<Record<keyof typeof LIFTED_TILE, number>>;

function measureReach(kind: BoardAddress['kind'], pixelsPerUnit: number): SpotReach {
  const { clearance, margin } = BUBBLE_PIXELS;
  if (kind !== 'tile') return { up: clearance, down: clearance, side: clearance };
  return {
    up: LIFTED_TILE.up * pixelsPerUnit + margin,
    down: LIFTED_TILE.down * pixelsPerUnit + margin,
    side: LIFTED_TILE.side * pixelsPerUnit + margin,
  };
}

function measureRun(count: number): number {
  const { button, gap, padding } = BUBBLE_PIXELS;
  return count * button + (count - 1) * gap + padding * HALF;
}

function keepWithin(start: number, length: number, room: number): number {
  const { margin } = BUBBLE_PIXELS;
  return Math.max(margin, Math.min(start, room - margin - length));
}

function isWithin(start: number, length: number, room: number): boolean {
  return keepWithin(start, length, room) === start;
}

// @FollowsBlueprint utils-geometry
export function placeBubble(
  spot: Point,
  buttons: number,
  visible: Bounds,
  viewport: Viewport,
  kind: BoardAddress['kind'],
): BubbleBox {
  const { button, gap, padding, margin } = BUBBLE_PIXELS;
  const room = viewport.width - (margin + padding) * HALF;
  const columns = Math.max(1, Math.min(buttons, Math.floor((room + gap) / (button + gap))));
  const width = measureRun(columns);
  const height = measureRun(Math.ceil(buttons / columns));
  const centre = boardToViewport(spot, visible, viewport);
  const reach = measureReach(kind, computeFit(visible, viewport).pixelsPerUnit);
  const box = { width, height };
  const left = keepWithin(centre.x - width / HALF, width, viewport.width);
  const above = centre.y - reach.up - height;
  if (above >= margin) return { ...box, left, top: keepWithin(above, height, viewport.height) };
  const below = centre.y + reach.down;
  const beside = [centre.x + reach.side, centre.x - reach.side - width].find((start) =>
    isWithin(start, width, viewport.width),
  );
  if (beside === undefined || isWithin(below, height, viewport.height)) {
    return { ...box, left, top: keepWithin(below, height, viewport.height) };
  }
  const top = keepWithin(centre.y - height / HALF, height, viewport.height);
  return { ...box, left: beside, top };
}
