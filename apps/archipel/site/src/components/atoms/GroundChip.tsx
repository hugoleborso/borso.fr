import { CHIP_SHADE_ID } from '@site/components/atoms/BoardDefs';
import { formatDiscSide } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureRise, raiseAbove, SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';

interface GroundChipProps {
  readonly at: Point;
  readonly radius: number;
  readonly thickness: number;
  readonly face: string;
  readonly side: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly strokeOpacity?: number;
}

// @FollowsBlueprint atom-plain
export function GroundChip({
  at,
  radius,
  thickness,
  face,
  side,
  stroke,
  strokeWidth,
  strokeOpacity = 1,
}: GroundChipProps) {
  const { shadowShift, shadowOpacity } = MARK.chip;
  const top = raiseAbove(at, thickness);
  const edge = formatDiscSide(top, radius, measureRise(thickness));
  return (
    <>
      <ellipse
        cx={at.x + HEX_RADIUS * shadowShift.x}
        cy={at.y + HEX_RADIUS * shadowShift.y}
        rx={radius}
        ry={radius * SEEN_DEPTH}
        fillOpacity={shadowOpacity}
        className="fill-piece-shadow"
      />
      <path
        data-chip-side
        d={edge}
        strokeWidth={strokeWidth}
        strokeOpacity={strokeOpacity}
        style={{ fill: side, stroke }}
      />
      <path d={edge} fill={`url(#${CHIP_SHADE_ID})`} />
      <ellipse
        cx={top.x}
        cy={top.y}
        rx={radius}
        ry={radius * SEEN_DEPTH}
        strokeWidth={strokeWidth}
        strokeOpacity={strokeOpacity}
        style={{ fill: face, stroke }}
      />
    </>
  );
}
