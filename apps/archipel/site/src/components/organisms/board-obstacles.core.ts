import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { cutFigureBody } from '@site/lib/board/figure-atlas.core';
import type { TagBox } from '@site/lib/board/figure-box.utils';
import type { BoardScene } from './board-scene.core';

const HALF = 2;

// @FollowsBlueprint core-view-projection
export function boxDrawnPieces(scene: Pick<BoardScene, 'figures' | 'merchant'>): TagBox[] {
  const { figures, merchant } = scene;
  const side = HEX_RADIUS * (MARK.merchant.coin * HALF + MARK.merchant.stroke);
  const drawn = [...figures.roads, ...figures.standing, ...figures.blockers].map((figure) => {
    const { x, y, width, height } = cutFigureBody(figure.sprite, figure.colour, figure.at);
    return { centre: { x: x + width / HALF, y: y + height / HALF }, width, height };
  });
  return merchant === null ? drawn : [...drawn, { centre: merchant.at, width: side, height: side }];
}
