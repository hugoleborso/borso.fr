import type { BuildingKind } from '@domain/game-state.types';
import { describeBuilding, placeUnitPoints, toneColour } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { SeatPaint } from '@site/styles/player-colours.utils';

interface BuildingMarkProps {
  readonly kind: BuildingKind;
  readonly at: Point;
  readonly paint: SeatPaint;
}

// @FollowsBlueprint atom-plain
export function BuildingMark({ kind, at, paint }: BuildingMarkProps) {
  const { building } = MARK;
  const size = HEX_RADIUS * building[kind];
  const outline = size * building.outline;
  const drawing = describeBuilding(kind);
  const shadowOrigin = {
    x: at.x + size * building.shadowShift.x,
    y: at.y + size * building.shadowShift.y,
  };
  return (
    <g data-building={kind} strokeLinejoin="round">
      <polygon
        points={placeUnitPoints(drawing.shadow, shadowOrigin, size)}
        opacity={building.shadowOpacity}
        style={{ fill: 'var(--color-piece-shadow)' }}
      />
      {drawing.faces.map((face, index) => (
        <polygon
          key={`outline-${index}`}
          points={placeUnitPoints(face.points, at, size)}
          strokeWidth={outline * building.outlineWide}
          style={{ fill: paint.edge, stroke: paint.edge }}
        />
      ))}
      {drawing.faces.map((face, index) => (
        <polygon
          key={`face-${index}`}
          points={placeUnitPoints(face.points, at, size)}
          strokeWidth={outline * building.outlineThin}
          style={{ fill: toneColour(paint.body, face.tone), stroke: paint.edge }}
        />
      ))}
    </g>
  );
}
