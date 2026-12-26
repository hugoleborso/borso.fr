import { BRASS_SHEEN_ID } from '@site/components/atoms/BoardDefs';
import { GroundChip } from '@site/components/atoms/GroundChip';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface BrassRoundProps {
  readonly at: Point;
}

// @FollowsBlueprint atom-plain
export function BrassRound({ at }: BrassRoundProps) {
  const { round } = MARK;
  return (
    <g data-corner-mark="open">
      <GroundChip
        at={at}
        radius={HEX_RADIUS * round.radius}
        thickness={HEX_RADIUS * round.thickness}
        face={`url(#${BRASS_SHEEN_ID})`}
        side="var(--color-gold-deep)"
        stroke="var(--color-brass-edge)"
        strokeWidth={HEX_RADIUS * round.stroke}
      />
    </g>
  );
}
