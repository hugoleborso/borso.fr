import { memo } from 'react';
import { PictureOnBoard } from '@site/components/molecules/PictureOnBoard';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import type { TerrainLook } from '@site/lib/board/board-layout.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { cutTilePicture } from '@site/lib/board/tile-atlas.core';

interface PaintedTileProps {
  readonly centre: Point;
  readonly look: TerrainLook;
}

// @FollowsBlueprint molecule-presentational
export const PaintedTile = memo(function PaintedTile({ centre, look }: PaintedTileProps) {
  return (
    <g data-tile={look}>
      <PictureOnBoard
        cut={cutTilePicture(look, centre)}
        plain={
          <polygon
            points={formatHex(centre, HEX_RADIUS * MARK.tile.face)}
            style={{ fill: `var(--color-tile-${look})` }}
          />
        }
      />
    </g>
  );
});
