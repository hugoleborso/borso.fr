import { GameIcon } from '@site/components/atoms/GameIcon';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface PirateMarkProps {
  readonly at: Point;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export function PirateMark({ at }: PirateMarkProps) {
  const { pirate } = MARK;
  const glyph = HEX_RADIUS * pirate.glyph;
  return (
    <g data-pirate>
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * pirate.coin}
        strokeWidth={HEX_RADIUS * pirate.stroke}
        style={{ fill: 'var(--color-pirate)', stroke: 'var(--color-pirate-ink)' }}
      />
      <GameIcon
        concept="marker.pirate"
        size={glyph}
        x={at.x - glyph / HALF}
        y={at.y - glyph / HALF}
        color="var(--color-pirate-ink)"
      />
    </g>
  );
}
