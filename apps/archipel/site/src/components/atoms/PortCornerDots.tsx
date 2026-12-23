import { memo } from 'react';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import type { PortAnchor } from '@site/lib/board/board-layout.core';
import { readPortPaint } from '@site/lib/board/board-port.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface PortCornerDotsProps {
  readonly port: PortAnchor;
}

// @FollowsBlueprint atom-plain
export const PortCornerDots = memo(function PortCornerDots({ port }: PortCornerDotsProps) {
  const { port: proportions } = MARK;
  const { dot } = readPortPaint(port.trade);
  return (
    <g>
      {port.corners.map((corner) => (
        <g key={`${corner.x}-${corner.y}`}>
          <circle
            cx={corner.x}
            cy={corner.y}
            r={HEX_RADIUS * proportions.dotOuter}
            strokeWidth={HEX_RADIUS * proportions.dotStroke}
            strokeOpacity={proportions.dotStrokeOpacity}
            style={{ fill: 'var(--color-on-dark)', stroke: 'var(--color-ink)' }}
          />
          <circle
            cx={corner.x}
            cy={corner.y}
            r={HEX_RADIUS * proportions.dotInner}
            style={{ fill: dot }}
          />
        </g>
      ))}
    </g>
  );
});
