import { SUN_SHEEN_ID } from '@site/components/atoms/BoardDefs';
import { GroundChip } from '@site/components/atoms/GroundChip';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface SunRoundProps {
  readonly at: Point;
}

// @FollowsBlueprint atom-plain
export function SunRound({ at }: SunRoundProps) {
  const { round } = MARK;
  return (
    <g data-corner-mark="open">
      <GroundChip
        at={at}
        radius={HEX_RADIUS * round.radius}
        thickness={HEX_RADIUS * round.thickness}
        face={`url(#${SUN_SHEEN_ID})`}
        side="var(--color-sun-deep)"
        stroke="var(--color-sun-rim)"
        strokeWidth={HEX_RADIUS * round.stroke}
      />
    </g>
  );
}
