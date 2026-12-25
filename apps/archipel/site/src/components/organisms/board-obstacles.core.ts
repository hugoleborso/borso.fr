import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { type Shape, traceGroundDisc } from '@site/lib/board/board-shape.utils';
import { outlineFigure } from '@site/lib/board/figure-atlas.core';
import type { AnchoredPirate } from '@site/lib/board/port-placing.core';
import type { BoardScene } from './board-scene.core';

const HALF = 2;
const MERCHANT_REACH = HEX_RADIUS * (MARK.merchant.coin + MARK.merchant.stroke / HALF);

// @FollowsBlueprint core-view-projection
export function outlinePieces({
  figures,
  merchant,
}: Pick<BoardScene, 'figures' | 'merchant'>): Shape[] {
  const drawn = [
    ...figures.roads,
    ...figures.standing,
    ...figures.blockers.filter(({ sprite }) => sprite !== 'pirate'),
  ].map((figure) => outlineFigure(figure.sprite, figure.at));
  return merchant === null ? drawn : [...drawn, traceGroundDisc(merchant.at, MERCHANT_REACH)];
}

export function anchorPirate({
  blockers,
}: Pick<BoardScene['figures'], 'blockers'>): AnchoredPirate | null {
  const [pirate = null] = blockers.flatMap(({ sprite, address, at }) =>
    sprite === 'pirate' && address.kind === 'tile'
      ? [{ tile: address.tile, outline: outlineFigure(sprite, at) }]
      : [],
  );
  return pirate;
}
