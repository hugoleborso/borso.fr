import { memo } from 'react';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { GameIcon } from '@site/components/atoms/GameIcon';

interface HiddenTileProps {
  readonly centre: Point;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export const HiddenTile = memo(function HiddenTile({ centre }: HiddenTileProps) {
  const { hidden } = MARK;
  const glyphSize = HEX_RADIUS * hidden.glyph;
  return (
    <g data-tile="hidden">
      <polygon
        points={formatHex(centre, HEX_RADIUS * hidden.radius)}
        strokeWidth={HEX_RADIUS * hidden.stroke}
        strokeDasharray={`${HEX_RADIUS * hidden.dash} ${HEX_RADIUS * hidden.gap}`}
        style={{ fill: 'var(--color-tile-hidden)', stroke: 'var(--color-tile-hidden-ink)' }}
      />
      <GameIcon
        concept="marker.hidden-tile"
        size={glyphSize}
        x={centre.x - glyphSize / HALF}
        y={centre.y - glyphSize / HALF}
        color="var(--color-tile-hidden-ink)"
      />
    </g>
  );
});
