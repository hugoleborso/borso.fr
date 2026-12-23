import type { Refusal } from '@domain/action.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface RefusedSpotMarkProps {
  readonly at: Point;
  readonly refusal: Refusal;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export function RefusedSpotMark({ at, refusal }: RefusedSpotMarkProps) {
  const icon = HEX_RADIUS * MARK.refused.icon;
  return (
    <g data-refused-spot={refusal} className="pointer-events-none">
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * MARK.refused.radius}
        strokeWidth={HEX_RADIUS * MARK.refused.rim}
        style={{ fill: 'var(--color-no)', stroke: 'var(--color-on-dark)' }}
      />
      <GameIcon
        concept={`refusal.${refusal}`}
        size={icon}
        x={at.x - icon / HALF}
        y={at.y - icon / HALF}
        color="var(--color-on-dark)"
      />
    </g>
  );
}
