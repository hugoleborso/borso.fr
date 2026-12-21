import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface MovingRingProps {
  readonly at: Point;
}

// @FollowsBlueprint atom-plain
export function MovingRing({ at }: MovingRingProps) {
  return (
    <circle
      data-moving-from
      cx={at.x}
      cy={at.y}
      r={HEX_RADIUS * MARK.moving.ring}
      strokeWidth={HEX_RADIUS * MARK.moving.stroke}
      style={{ fill: 'none', stroke: 'var(--color-gold)' }}
    />
  );
}
