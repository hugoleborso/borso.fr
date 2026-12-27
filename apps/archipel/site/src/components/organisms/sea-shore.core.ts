import type { Bounds } from '@site/lib/board/board-layout.core';
import type { SeaView } from '@site/lib/sea/sea-scene.store';
import { boardToViewport, computeFit, type Viewport } from './board-viewport.core';

const GROUND_ORIGIN = { x: 0, y: 0 };

// @FollowsBlueprint utils-geometry
export function viewSeaThrough(whole: Bounds, visible: Bounds, viewport: Viewport): SeaView {
  const origin = boardToViewport(GROUND_ORIGIN, visible, viewport);
  return {
    left: viewport.left + origin.x,
    top: viewport.top + origin.y,
    pixelsPerUnit: computeFit(visible, viewport).pixelsPerUnit,
    openedPixelsPerUnit: computeFit(whole, viewport).pixelsPerUnit,
  };
}
