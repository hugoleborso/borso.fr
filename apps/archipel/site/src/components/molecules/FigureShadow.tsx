import { AtlasImage } from '@site/components/atoms/AtlasImage';
import type { Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import {
  cutFigureShadow,
  type FigureSprite,
  SHADOW_SHEET,
} from '@site/lib/board/figure-atlas.core';
import { FIGURE_SHEETS } from '@site/lib/board/figure-images.store';

interface FigureShadowProps {
  readonly sprite: FigureSprite;
  readonly at: Point;
  readonly isPlanned: boolean;
}

// @FollowsBlueprint molecule-presentational
export function FigureShadow({ sprite, at, isPlanned }: FigureShadowProps) {
  return (
    <g opacity={isPlanned ? MARK.plan.opacity : undefined}>
      <AtlasImage
        source={FIGURE_SHEETS.shadows}
        sheet={SHADOW_SHEET}
        cut={cutFigureShadow(sprite, at)}
      />
    </g>
  );
}
