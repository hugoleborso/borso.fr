import { formatHex } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface TileTargetProps {
  readonly centre: Point;
}

// @FollowsBlueprint atom-plain
export function TileTarget({ centre }: TileTargetProps) {
  const { target } = MARK;
  return (
    <polygon
      points={formatHex(centre, HEX_RADIUS * target.tileRing)}
      strokeWidth={HEX_RADIUS * target.tileRingStroke}
      strokeDasharray={`${HEX_RADIUS * target.tileDash} ${HEX_RADIUS * target.tileGap}`}
      strokeLinejoin="round"
      style={{ fill: 'transparent', stroke: 'var(--color-gold)' }}
    />
  );
}
