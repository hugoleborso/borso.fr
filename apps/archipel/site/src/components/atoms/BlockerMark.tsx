import { BLOCKER_BODY_STEPS, formatPath } from '@site/lib/board/board-drawing.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { Point } from '@site/lib/board/board-geometry.core';

interface BlockerMarkProps {
  readonly at: Point;
  readonly size: number;
}

// @FollowsBlueprint atom-plain
export function BlockerMark({ at, size }: BlockerMarkProps) {
  const { blocker } = MARK;
  const strokeWidth = size * blocker.stroke;
  const outline = { stroke: 'var(--color-piece-outline-on-dark)', fill: 'var(--color-blocker)' };
  return (
    <g data-blocker strokeLinejoin="round">
      <ellipse
        cx={at.x + size * blocker.shadow.x}
        cy={at.y + size * blocker.shadow.y}
        rx={size * blocker.shadow.across}
        ry={size * blocker.shadow.down}
        opacity={blocker.shadowOpacity}
        style={{ fill: 'var(--color-piece-shadow)' }}
      />
      <path
        d={formatPath(BLOCKER_BODY_STEPS, size, at)}
        strokeWidth={strokeWidth}
        style={outline}
      />
      <circle
        cx={at.x + size * blocker.head.x}
        cy={at.y + size * blocker.head.y}
        r={size * blocker.head.radius}
        strokeWidth={strokeWidth}
        style={outline}
      />
      <circle
        cx={at.x + size * blocker.shine.x}
        cy={at.y + size * blocker.shine.y}
        r={size * blocker.shine.radius}
        style={{ fill: 'var(--color-blocker-lit)' }}
      />
      <ellipse
        cx={at.x + size * blocker.foot.x}
        cy={at.y + size * blocker.foot.y}
        rx={size * blocker.foot.across}
        ry={size * blocker.foot.down}
        opacity={blocker.footOpacity}
        style={{ fill: 'var(--color-piece-outline)' }}
      />
    </g>
  );
}
