import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface CityWallMarkProps {
  readonly at: Point;
}

// @FollowsBlueprint atom-plain
export function CityWallMark({ at }: CityWallMarkProps) {
  const { wall } = MARK;
  return (
    <rect
      data-wall
      x={at.x + HEX_RADIUS * wall.left}
      y={at.y + HEX_RADIUS * wall.top}
      width={HEX_RADIUS * wall.width}
      height={HEX_RADIUS * wall.height}
      rx={HEX_RADIUS * wall.corner}
      strokeWidth={HEX_RADIUS * wall.stroke}
      style={{ fill: 'var(--color-city-wall)', stroke: 'var(--color-piece-outline)' }}
    />
  );
}
