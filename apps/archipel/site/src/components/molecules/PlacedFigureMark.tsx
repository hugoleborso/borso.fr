import { memo } from 'react';
import { isSameData } from '@site/lib/plain-data.utils';
import { FigureBody } from '@site/components/molecules/FigureBody';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { FigureSprite } from '@site/lib/board/figure-atlas.core';
import type { PaintName } from '@site/styles/player-colours.utils';

interface PlacedFigureMarkProps {
  readonly figure: {
    readonly sprite: FigureSprite;
    readonly colour: PaintName | null;
    readonly at: Point;
    readonly isPlanned: boolean;
  };
  readonly isLifted: boolean;
}

const LIFT = HEX_RADIUS * MARK.lampEdge.lift;

// @FollowsBlueprint molecule-presentational
export const PlacedFigureMark = memo(function PlacedFigureMark({
  figure,
  isLifted,
}: PlacedFigureMarkProps) {
  const { sprite, colour, at, isPlanned } = figure;
  const bodyAt = isLifted ? { x: at.x, y: at.y - LIFT } : at;
  return (
    <g
      className="pointer-events-none"
      opacity={isPlanned ? MARK.plan.opacity : undefined}
      data-figure={sprite}
      data-planned={isPlanned || undefined}
    >
      <FigureBody sprite={sprite} colour={colour} at={bodyAt} />
    </g>
  );
}, isSameData);
