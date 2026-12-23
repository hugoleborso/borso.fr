import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface PortCornerDotProps {
  readonly at: Point;
  readonly fill: string;
}

// @FollowsBlueprint atom-plain
export function PortCornerDot({ at, fill }: PortCornerDotProps) {
  const { port } = MARK;
  return (
    <g>
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * port.dotOuter}
        strokeWidth={HEX_RADIUS * port.dotStroke}
        strokeOpacity={port.dotStrokeOpacity}
        style={{ fill: 'var(--color-on-dark)', stroke: 'var(--color-ink)' }}
      />
      <circle cx={at.x} cy={at.y} r={HEX_RADIUS * port.dotInner} style={{ fill }} />
    </g>
  );
}
