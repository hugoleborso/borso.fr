import { memo } from 'react';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';

interface SandHaloProps {
  readonly centres: readonly Point[];
}

// @FollowsBlueprint atom-plain
export const SandHalo = memo(function SandHalo({ centres }: SandHaloProps) {
  const radius = HEX_RADIUS * MARK.sand.radius;
  const strokeWidth = HEX_RADIUS * MARK.sand.stroke;
  const drop = HEX_RADIUS * MARK.sand.drop;
  return (
    <g strokeLinejoin="round">
      {centres.map((centre) => (
        <polygon
          key={`deep-${centre.x}-${centre.y}`}
          points={formatHex({ x: centre.x, y: centre.y + drop }, radius)}
          strokeWidth={strokeWidth}
          style={{ fill: 'var(--color-sand-deep)', stroke: 'var(--color-sand-deep)' }}
        />
      ))}
      {centres.map((centre) => (
        <polygon
          key={`sand-${centre.x}-${centre.y}`}
          points={formatHex(centre, radius)}
          strokeWidth={strokeWidth}
          style={{ fill: 'var(--color-sand)', stroke: 'var(--color-sand)' }}
        />
      ))}
    </g>
  );
});
