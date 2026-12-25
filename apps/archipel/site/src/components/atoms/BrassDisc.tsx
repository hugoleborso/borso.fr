import { BRASS_SHEEN_ID } from '@site/components/atoms/BoardDefs';
import { GroundChip } from '@site/components/atoms/GroundChip';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureRise } from '@site/lib/board/board-tilt.utils';
import { measureDisc, type StandingSprite } from '@site/lib/board/figure-atlas.core';

interface BrassDiscProps {
  readonly at: Point;
  readonly sprite: StandingSprite;
  readonly isChosen: boolean;
}

// @FollowsBlueprint atom-plain
export function BrassDisc({ at, sprite, isChosen }: BrassDiscProps) {
  const { disc } = MARK;
  const thickness = HEX_RADIUS * disc.thickness;
  return (
    <g data-corner-mark={isChosen ? 'chosen-figure' : 'figure'}>
      <GroundChip
        at={{ x: at.x, y: at.y + measureRise(thickness) }}
        radius={measureDisc(sprite, isChosen).across}
        thickness={thickness}
        face={`url(#${BRASS_SHEEN_ID})`}
        side="var(--color-gold-deep)"
        stroke="var(--color-brass-edge)"
        strokeWidth={HEX_RADIUS * disc.rim}
      />
    </g>
  );
}
