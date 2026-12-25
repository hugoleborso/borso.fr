import { memo } from 'react';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { TileSlab } from '@site/components/atoms/TileSlab';
import {
  formatHex,
  listGlyphSpots,
  readTileGradientId,
  toneColour,
} from '@site/lib/board/board-drawing.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import type { TileLook } from '@site/lib/board/board-layout.core';
import { formatGroundPlane } from '@site/lib/board/board-tilt.utils';

interface PaintedTileProps {
  readonly centre: Point;
  readonly look: TileLook;
  readonly glyph: IconConcept;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export const PaintedTile = memo(function PaintedTile({ centre, look, glyph }: PaintedTileProps) {
  const { tile } = MARK;
  const glyphSize = HEX_RADIUS * tile.glyph;
  const ink = toneColour(`var(--color-tile-${look})`, tile.glyphTone);
  return (
    <g data-tile={look} strokeLinejoin="round">
      <TileSlab
        centre={centre}
        face={`url(#${readTileGradientId(look)})`}
        side={`var(--color-tile-${look}-side)`}
        edge={`var(--color-tile-${look}-edge)`}
      />
      <polygon
        points={formatHex(centre, HEX_RADIUS * tile.innerLine)}
        fill="none"
        strokeWidth={HEX_RADIUS * tile.innerStroke}
        strokeOpacity={tile.innerOpacity}
        strokeDasharray={`${HEX_RADIUS * tile.dash} ${HEX_RADIUS * tile.gap}`}
        style={{ stroke: 'var(--color-on-dark)' }}
      />
      <g opacity={tile.glyphOpacity} transform={formatGroundPlane(centre)}>
        {listGlyphSpots(HEX_RADIUS).map((spot) => (
          <g
            key={`${spot.degrees}`}
            transform={`rotate(${spot.degrees} ${spot.at.x} ${spot.at.y})`}
          >
            <GameIcon
              concept={glyph}
              size={glyphSize}
              x={spot.at.x - glyphSize / HALF}
              y={spot.at.y - glyphSize / HALF}
              color={ink}
            />
          </g>
        ))}
      </g>
    </g>
  );
});
