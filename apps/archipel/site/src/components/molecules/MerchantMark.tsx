import { GameIcon } from '@site/components/atoms/GameIcon';
import { GroundChip } from '@site/components/atoms/GroundChip';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { formatGroundPlane, raiseAbove } from '@site/lib/board/board-tilt.utils';
import type { SeatPaint } from '@site/styles/player-colours.utils';

interface MerchantMarkProps {
  readonly at: Point;
  readonly paint: SeatPaint;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export function MerchantMark({ at, paint }: MerchantMarkProps) {
  const { merchant } = MARK;
  const thickness = HEX_RADIUS * merchant.thickness;
  const sign = HEX_RADIUS * merchant.sign;
  return (
    <g data-merchant>
      <GroundChip
        at={at}
        radius={HEX_RADIUS * merchant.coin}
        thickness={thickness}
        face={paint.fill}
        side={paint.fill}
        stroke={paint.edge}
        strokeWidth={HEX_RADIUS * merchant.stroke}
      />
      <g transform={formatGroundPlane(raiseAbove(at, thickness))}>
        <GameIcon
          concept="marker.merchant"
          size={sign}
          x={-sign / HALF}
          y={-sign / HALF}
          color={paint.ink}
        />
      </g>
    </g>
  );
}
