import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { type Shape, traceDisc } from '@site/lib/board/board-shape.utils';
import { outlineFigure } from '@site/lib/board/figure-atlas.core';
import type { BoardScene } from './board-scene.core';

const HALF = 2;
const MERCHANT_REACH = HEX_RADIUS * (MARK.merchant.coin + MARK.merchant.stroke / HALF);

// @FollowsBlueprint core-view-projection
export function outlinePieces({
  figures,
  merchant,
}: Pick<BoardScene, 'figures' | 'merchant'>): Shape[] {
  const drawn = [...figures.roads, ...figures.standing, ...figures.blockers].map((figure) =>
    outlineFigure(figure.sprite, figure.at),
  );
  return merchant === null ? drawn : [...drawn, traceDisc(merchant.at, MERCHANT_REACH)];
}
