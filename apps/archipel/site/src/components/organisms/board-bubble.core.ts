import type { Point } from '@site/lib/board/board-geometry.core';
import type { Bounds } from '@site/lib/board/board-layout.core';
import { boardToViewport, type Viewport } from './board-viewport.core';

export interface BubbleBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export const BUBBLE_PIXELS = { button: 44, gap: 8, padding: 8, margin: 6, clearance: 26 } as const;
const HALF = 2;

function measureRun(count: number): number {
  const { button, gap, padding } = BUBBLE_PIXELS;
  return count * button + (count - 1) * gap + padding * HALF;
}

function keepWithin(start: number, length: number, room: number): number {
  const { margin } = BUBBLE_PIXELS;
  return Math.max(margin, Math.min(start, room - margin - length));
}

// @FollowsBlueprint utils-geometry
export function placeBubble(
  spot: Point,
  buttons: number,
  visible: Bounds,
  viewport: Viewport,
): BubbleBox {
  const { button, gap, padding, margin, clearance } = BUBBLE_PIXELS;
  const room = viewport.width - (margin + padding) * HALF;
  const columns = Math.max(1, Math.min(buttons, Math.floor((room + gap) / (button + gap))));
  const width = measureRun(columns);
  const height = measureRun(Math.ceil(buttons / columns));
  const centre = boardToViewport(spot, visible, viewport);
  const above = centre.y - clearance - height;
  return {
    left: keepWithin(centre.x - width / HALF, width, viewport.width),
    top: keepWithin(above < margin ? centre.y + clearance : above, height, viewport.height),
    width,
    height,
  };
}
