import { memo } from 'react';
import { PictureOnBoard } from '@site/components/molecules/PictureOnBoard';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { cutTilePicture } from '@site/lib/board/tile-atlas.core';

interface HiddenTileProps {
  readonly centre: Point;
}

const ORIGIN: Point = { x: 0, y: 0 };
const SECONDS_APART = 2.3;

// @FollowsBlueprint molecule-presentational
export const HiddenTile = memo(function HiddenTile({ centre }: HiddenTileProps) {
  const startedSecondsAgo = Math.abs(centre.x + centre.y) * SECONDS_APART;
  return (
    <g data-tile="hidden" transform={`translate(${centre.x} ${centre.y})`}>
      <g
        className="motion-safe:animate-mist-drift"
        style={{ animationDelay: `${-startedSecondsAgo}s` }}
      >
        <PictureOnBoard
          cut={cutTilePicture('mist', ORIGIN)}
          plain={
            <polygon
              points={formatHex(ORIGIN, HEX_RADIUS * MARK.tile.face)}
              className="fill-tile-hidden"
            />
          }
        />
      </g>
    </g>
  );
});
