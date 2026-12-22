import { BRASS_SHEEN_ID } from '@site/components/atoms/BoardDefs';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface BrassRoundProps {
  readonly at: Point;
}

// @FollowsBlueprint atom-plain
export function BrassRound({ at }: BrassRoundProps) {
  const { round } = MARK;
  const radius = HEX_RADIUS * round.radius;
  return (
    <g data-corner-mark="open">
      <circle
        cx={at.x + HEX_RADIUS * round.shadowShift.x}
        cy={at.y + HEX_RADIUS * round.shadowShift.y}
        r={radius}
        fillOpacity={round.shadowOpacity}
        className="fill-piece-shadow"
      />
      <circle
        cx={at.x}
        cy={at.y}
        r={radius}
        strokeWidth={HEX_RADIUS * round.stroke}
        fill={`url(#${BRASS_SHEEN_ID})`}
        className="stroke-brass-edge"
      />
    </g>
  );
}
