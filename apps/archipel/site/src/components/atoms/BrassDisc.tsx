import { BRASS_SHEEN_ID } from '@site/components/atoms/BoardDefs';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { StandingSprite } from '@site/lib/board/figure-atlas.core';

interface BrassDiscProps {
  readonly at: Point;
  readonly sprite: StandingSprite;
  readonly isChosen: boolean;
}

// @FollowsBlueprint atom-plain
export function BrassDisc({ at, sprite, isChosen }: BrassDiscProps) {
  const { disc } = MARK;
  const across = HEX_RADIUS * (disc.radius[sprite] + (isChosen ? disc.chosenSpread : 0));
  const down = across * disc.flatten;
  const top = at.y + HEX_RADIUS * disc.drop;
  return (
    <g data-corner-mark={isChosen ? 'chosen-figure' : 'figure'}>
      <ellipse
        cx={at.x + HEX_RADIUS * disc.shadowShift.x}
        cy={top + HEX_RADIUS * disc.shadowShift.y}
        rx={across}
        ry={down}
        fillOpacity={disc.shadowOpacity}
        className="fill-piece-shadow"
      />
      <ellipse
        cx={at.x}
        cy={top + HEX_RADIUS * disc.thickness}
        rx={across}
        ry={down}
        className="fill-brass-edge"
      />
      <ellipse
        cx={at.x}
        cy={top}
        rx={across}
        ry={down}
        strokeWidth={HEX_RADIUS * disc.rim}
        fill={`url(#${BRASS_SHEEN_ID})`}
        className="stroke-brass-edge"
      />
    </g>
  );
}
