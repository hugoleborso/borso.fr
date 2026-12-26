import { memo } from 'react';
import { AtlasImage } from '@site/components/atoms/AtlasImage';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import type { TerrainLook } from '@site/lib/board/board-layout.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { TILE_SHEET_SOURCE, useAreTilePicturesReady } from '@site/lib/board/figure-images.store';
import { cutTilePicture, TILE_SHEET } from '@site/lib/board/tile-atlas.core';

interface PaintedTileProps {
  readonly centre: Point;
  readonly look: TerrainLook;
}

// @FollowsBlueprint molecule-presentational
export const PaintedTile = memo(function PaintedTile({ centre, look }: PaintedTileProps) {
  const isPictured = useAreTilePicturesReady();
  return (
    <g data-tile={look}>
      {isPictured ? (
        <AtlasImage
          source={TILE_SHEET_SOURCE}
          sheet={TILE_SHEET}
          cut={cutTilePicture(look, centre)}
        />
      ) : (
        <polygon
          points={formatHex(centre, HEX_RADIUS * MARK.tile.face)}
          style={{ fill: `var(--color-tile-${look})` }}
        />
      )}
    </g>
  );
});
