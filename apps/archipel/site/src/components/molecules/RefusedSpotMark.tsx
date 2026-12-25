import type { Refusal } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import { isFigureConcept } from '@site/components/atoms/figure-icons.core';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface RefusedSpotMarkProps {
  readonly at: Point;
  readonly refusal: Refusal;
  readonly colour: PlayerColour | null;
}

const HALF = 2;

const BADGE_STYLE = {
  icon: { fill: 'var(--color-no)', stroke: 'var(--color-on-dark)' },
  figure: { fill: 'var(--color-parchment-light)', stroke: 'var(--color-no)' },
} as const;

// @FollowsBlueprint molecule-presentational
export function RefusedSpotMark({ at, refusal, colour }: RefusedSpotMarkProps) {
  const concept = `refusal.${refusal}` as const;
  const icon = HEX_RADIUS * MARK.refused.icon;
  return (
    <g data-refused-spot={refusal} className="pointer-events-none">
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * MARK.refused.radius}
        strokeWidth={HEX_RADIUS * MARK.refused.rim}
        style={BADGE_STYLE[isFigureConcept(concept) ? 'figure' : 'icon']}
      />
      <ConceptIcon
        concept={concept}
        colour={colour}
        size={icon}
        x={at.x - icon / HALF}
        y={at.y - icon / HALF}
        iconColor="var(--color-on-dark)"
      />
    </g>
  );
}
