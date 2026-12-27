import type { ReactNode } from 'react';
import { SUN_SHEEN_ID } from '@site/components/atoms/BoardDefs';
import { formatHex, formatLift } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface LiftedTileProps {
  readonly centre: Point;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function LiftedTile({ centre, children }: LiftedTileProps) {
  const { lampTile } = MARK;
  const shadowAt = {
    x: centre.x + HEX_RADIUS * lampTile.shadowShift.x,
    y: centre.y + HEX_RADIUS * lampTile.shadowShift.y,
  };
  return (
    <g data-floats-over data-tile-mark="chosen">
      {Object.values(lampTile.shadowSpread).map((spread) => (
        <polygon
          key={spread}
          points={formatHex(shadowAt, HEX_RADIUS * spread)}
          fillOpacity={lampTile.shadowOpacity}
          className="fill-piece-shadow"
        />
      ))}
      <g transform={formatLift(centre, HEX_RADIUS * lampTile.lift, lampTile.scale)}>
        {children}
        <polygon
          points={formatHex(centre, HEX_RADIUS * lampTile.rim)}
          strokeWidth={HEX_RADIUS * lampTile.rimStroke}
          strokeLinejoin="round"
          fill="none"
          stroke={`url(#${SUN_SHEEN_ID})`}
        />
      </g>
    </g>
  );
}
