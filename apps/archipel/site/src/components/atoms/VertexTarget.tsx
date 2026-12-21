import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface VertexTargetProps {
  readonly at: Point;
}

// @FollowsBlueprint atom-plain
export function VertexTarget({ at }: VertexTargetProps) {
  const { target } = MARK;
  return (
    <g>
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * target.ring}
        strokeWidth={HEX_RADIUS * target.ringStroke}
        strokeOpacity={target.ringOpacity}
        style={{ fill: 'none', stroke: 'var(--color-gold)' }}
      />
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * target.dot}
        strokeWidth={HEX_RADIUS * target.ringStroke}
        style={{ fill: 'var(--color-on-dark)', stroke: 'var(--color-gold-deep)' }}
      />
    </g>
  );
}
