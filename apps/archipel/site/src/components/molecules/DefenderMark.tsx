import { GameIcon } from '@site/components/atoms/GameIcon';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { SeatPaint } from '@site/styles/player-colours.utils';

interface DefenderMarkProps {
  readonly at: Point;
  readonly paint: SeatPaint;
  readonly isActive: boolean;
}

const HALF = 2;
const FULL_OPACITY = 1;

// @FollowsBlueprint molecule-presentational
export function DefenderMark({ at, paint, isActive }: DefenderMarkProps) {
  const { defender } = MARK;
  const helm = HEX_RADIUS * defender.helm;
  return (
    <g
      data-defender={isActive ? 'active' : 'idle'}
      opacity={isActive ? FULL_OPACITY : defender.idleOpacity}
    >
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * defender.coin}
        strokeWidth={HEX_RADIUS * defender.stroke}
        style={{ fill: paint.fill, stroke: paint.edge }}
      />
      <GameIcon
        concept="marker.defender"
        size={helm}
        x={at.x - helm / HALF}
        y={at.y - helm / HALF}
        color={paint.ink}
      />
    </g>
  );
}
