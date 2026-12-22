import { GameIcon } from '@site/components/atoms/GameIcon';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { SeatPaint } from '@site/styles/player-colours.utils';

interface MerchantMarkProps {
  readonly at: Point;
  readonly paint: SeatPaint;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export function MerchantMark({ at, paint }: MerchantMarkProps) {
  const { merchant } = MARK;
  const sign = HEX_RADIUS * merchant.sign;
  return (
    <g data-merchant>
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * merchant.coin}
        strokeWidth={HEX_RADIUS * merchant.stroke}
        style={{ fill: paint.fill, stroke: paint.edge }}
      />
      <GameIcon
        concept="marker.merchant"
        size={sign}
        x={at.x - sign / HALF}
        y={at.y - sign / HALF}
        color={paint.ink}
      />
    </g>
  );
}
