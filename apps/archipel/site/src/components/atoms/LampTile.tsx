import { LAMP_FACE_ID } from '@site/components/atoms/BoardDefs';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface LampTileProps {
  readonly centre: Point;
}

// @FollowsBlueprint atom-plain
export function LampTile({ centre }: LampTileProps) {
  return (
    <polygon
      points={formatHex(centre, HEX_RADIUS * MARK.lampTile.face)}
      fill={`url(#${LAMP_FACE_ID})`}
      data-tile-mark="possible"
    />
  );
}
