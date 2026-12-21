import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import type { EdgeLayout } from '@site/lib/board/board-layout.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface EdgeTargetProps {
  readonly edge: EdgeLayout;
}

const HALF = 2;

// @FollowsBlueprint atom-plain
export function EdgeTarget({ edge }: EdgeTargetProps) {
  const { target } = MARK;
  const length = HEX_RADIUS * target.edgeLength;
  const thickness = HEX_RADIUS * target.edgeThickness;
  return (
    <rect
      x={-length / HALF}
      y={-thickness / HALF}
      width={length}
      height={thickness}
      rx={thickness / HALF}
      transform={`translate(${edge.middle.x} ${edge.middle.y}) rotate(${edge.degrees})`}
      strokeWidth={HEX_RADIUS * target.ringStroke}
      style={{ fill: 'var(--color-on-dark)', stroke: 'var(--color-gold-deep)' }}
    />
  );
}
