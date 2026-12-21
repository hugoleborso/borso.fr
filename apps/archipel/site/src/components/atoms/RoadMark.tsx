import { toneColour } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import type { EdgeLayout } from '@site/lib/board/board-layout.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { SeatPaint } from '@site/styles/player-colours.utils';

interface RoadMarkProps {
  readonly edge: EdgeLayout;
  readonly paint: SeatPaint;
}

const HALF = 2;

// @FollowsBlueprint atom-plain
export function RoadMark({ edge, paint }: RoadMarkProps) {
  const { road } = MARK;
  const length = HEX_RADIUS * road.length;
  const thickness = HEX_RADIUS * road.thickness;
  const drop = HEX_RADIUS * road.drop;
  const box = {
    x: -length / HALF,
    y: -thickness / HALF,
    width: length,
    height: thickness,
    rx: HEX_RADIUS * road.corner,
  };
  const turn = `rotate(${edge.degrees})`;
  const strokeWidth = HEX_RADIUS * road.stroke;
  return (
    <g data-road transform={`translate(${edge.middle.x} ${edge.middle.y})`}>
      <rect
        {...box}
        transform={`translate(${HEX_RADIUS * road.shadowShift.x} ${drop + HEX_RADIUS * road.shadowShift.y}) ${turn}`}
        opacity={road.shadowOpacity}
        style={{ fill: 'var(--color-piece-shadow)' }}
      />
      <rect
        {...box}
        transform={`translate(0 ${drop}) ${turn}`}
        strokeWidth={strokeWidth}
        style={{ fill: toneColour(paint.body, road.sideTone), stroke: paint.edge }}
      />
      <rect
        {...box}
        transform={turn}
        strokeWidth={strokeWidth}
        style={{ fill: toneColour(paint.body, road.topTone), stroke: paint.edge }}
      />
      <line
        x1={-length / HALF + thickness / HALF}
        y1={thickness * road.shineLift}
        x2={length / HALF - thickness / HALF}
        y2={thickness * road.shineLift}
        transform={turn}
        strokeOpacity={road.shineOpacity}
        strokeWidth={thickness * road.shineWidth}
        strokeLinecap="round"
        style={{ stroke: 'white' }}
      />
    </g>
  );
}
