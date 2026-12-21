import {
  describeShipDeck,
  describeShipHull,
  placeUnitPoints,
  SHIP_SAIL,
  toneColour,
} from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { SeatPaint } from '@site/styles/player-colours.utils';

interface ShipMarkProps {
  readonly at: Point;
  readonly paint: SeatPaint;
}

const ORIGIN = { x: 0, y: 0 };

// @FollowsBlueprint atom-plain
export function ShipMark({ at, paint }: ShipMarkProps) {
  const { ship } = MARK;
  const size = HEX_RADIUS * ship.size;
  const strokeWidth = size * ship.stroke;
  return (
    <g data-ship transform={`translate(${at.x} ${at.y})`} strokeLinejoin="round">
      <path
        d={describeShipHull(size, { x: size * ship.shadowShift.x, y: size * ship.shadowShift.y })}
        opacity={ship.shadowOpacity}
        style={{ fill: 'var(--color-wake)' }}
      />
      <path
        d={describeShipHull(size, { x: 0, y: size * ship.sideDrop })}
        strokeWidth={strokeWidth}
        style={{ fill: toneColour(paint.body, ship.sideTone), stroke: paint.edge }}
      />
      <path
        d={describeShipHull(size, ORIGIN)}
        strokeWidth={strokeWidth}
        style={{ fill: paint.body, stroke: paint.edge }}
      />
      <path d={describeShipDeck(size)} style={{ fill: toneColour(paint.body, ship.deckTone) }} />
      <circle
        cx={size * ship.mastShift.x}
        cy={size * ship.mastShift.y}
        r={size * ship.mast}
        style={{ fill: paint.edge }}
      />
      <polygon
        points={placeUnitPoints(SHIP_SAIL, ORIGIN, size)}
        strokeWidth={strokeWidth}
        style={{ fill: toneColour(paint.body, ship.sailTone), stroke: paint.edge }}
      />
    </g>
  );
}
