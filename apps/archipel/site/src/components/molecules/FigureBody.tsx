import { AtlasImage } from '@site/components/atoms/AtlasImage';
import type { Point } from '@site/lib/board/board-geometry.core';
import { BODY_SHEET, cutFigureBody, type FigureSprite } from '@site/lib/board/figure-atlas.core';
import { FIGURE_SHEETS } from '@site/lib/board/figure-images.store';
import type { PaintName } from '@site/styles/player-colours.utils';

interface FigureBodyProps {
  readonly sprite: FigureSprite;
  readonly colour: PaintName | null;
  readonly at: Point;
  readonly scale?: number;
}

// @FollowsBlueprint molecule-presentational
export function FigureBody({ sprite, colour, at, scale }: FigureBodyProps) {
  return (
    <AtlasImage
      source={FIGURE_SHEETS.bodies}
      sheet={BODY_SHEET}
      cut={cutFigureBody(sprite, colour, at, scale)}
    />
  );
}
