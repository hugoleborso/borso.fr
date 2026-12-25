import { memo } from 'react';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { formatGroundPlane } from '@site/lib/board/board-tilt.utils';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { TileSlab } from '@site/components/atoms/TileSlab';

interface HiddenTileProps {
  readonly centre: Point;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export const HiddenTile = memo(function HiddenTile({ centre }: HiddenTileProps) {
  const { hidden, tile } = MARK;
  const glyphSize = HEX_RADIUS * hidden.glyph;
  return (
    <g data-tile="hidden" strokeLinejoin="round">
      <TileSlab
        centre={centre}
        face="var(--color-tile-hidden)"
        side="var(--color-tile-hidden-ink)"
        edge="var(--color-on-dark)"
      />
      <polygon
        points={formatHex(centre, HEX_RADIUS * tile.innerLine)}
        fill="none"
        strokeWidth={HEX_RADIUS * hidden.stroke}
        strokeDasharray={`${HEX_RADIUS * hidden.dash} ${HEX_RADIUS * hidden.gap}`}
        style={{ stroke: 'var(--color-tile-hidden-ink)' }}
      />
      <g transform={formatGroundPlane(centre)}>
        <GameIcon
          concept="marker.hidden-tile"
          size={glyphSize}
          x={-glyphSize / HALF}
          y={-glyphSize / HALF}
          color="var(--color-tile-hidden-ink)"
        />
      </g>
    </g>
  );
});
