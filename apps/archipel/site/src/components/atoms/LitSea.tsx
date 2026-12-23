import { BRASS_SHEEN_ID } from '@site/components/atoms/BoardDefs';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface LitSeaProps {
  readonly centre: Point;
}

// @FollowsBlueprint atom-plain
export function LitSea({ centre }: LitSeaProps) {
  const { litSea } = MARK;
  const outline = formatHex(centre, HEX_RADIUS * litSea.radius);
  return (
    <g strokeLinejoin="round" data-tile-mark="chosen">
      <polygon
        points={outline}
        strokeWidth={HEX_RADIUS * litSea.rim}
        fillOpacity={litSea.faceOpacity}
        className="fill-lamp stroke-brass-edge"
      />
      <polygon
        points={outline}
        strokeWidth={HEX_RADIUS * litSea.brass}
        fill="none"
        stroke={`url(#${BRASS_SHEEN_ID})`}
      />
    </g>
  );
}
