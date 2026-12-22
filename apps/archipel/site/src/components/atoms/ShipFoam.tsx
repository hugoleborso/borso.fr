import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface ShipFoamProps {
  readonly at: Point;
}

// @FollowsBlueprint atom-plain
export function ShipFoam({ at }: ShipFoamProps) {
  const { foam } = MARK;
  return (
    <ellipse
      cx={at.x}
      cy={at.y + HEX_RADIUS * foam.drop}
      rx={HEX_RADIUS * foam.across}
      ry={HEX_RADIUS * foam.down}
      strokeWidth={HEX_RADIUS * foam.stroke}
      strokeOpacity={foam.strokeOpacity}
      fillOpacity={foam.fillOpacity}
      className="fill-sea-tile-wave stroke-sea-tile-wave"
      data-ship-foam
    />
  );
}
