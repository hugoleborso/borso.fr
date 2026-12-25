import {
  formatHex,
  formatLitEdges,
  formatPoints,
  formatWalls,
  toneColour,
} from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, listHexCorners, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureRise } from '@site/lib/board/board-tilt.utils';

interface TileSlabProps {
  readonly centre: Point;
  readonly face: string;
  readonly side: string;
  readonly edge: string;
}

// @FollowsBlueprint atom-plain
export function TileSlab({ centre, face, side, edge }: TileSlabProps) {
  const { tile } = MARK;
  const corners = listHexCorners(centre, HEX_RADIUS * tile.face);
  const drop = measureRise(HEX_RADIUS * tile.thickness);
  const walls = formatWalls(corners, drop);
  const shadowAt = {
    x: centre.x + HEX_RADIUS * tile.shadowShift.x,
    y: centre.y + HEX_RADIUS * tile.shadowShift.y,
  };
  return (
    <>
      <polygon
        points={formatHex(shadowAt, HEX_RADIUS * tile.face)}
        fillOpacity={tile.shadowOpacity}
        className="fill-piece-shadow"
      />
      <polygon
        data-wall="left"
        points={walls.left}
        style={{ fill: toneColour(side, tile.leftWallTone) }}
      />
      <polygon
        data-wall="right"
        points={walls.right}
        style={{ fill: toneColour(side, tile.rightWallTone) }}
      />
      <polygon
        points={formatPoints(corners)}
        fill={face}
        strokeWidth={HEX_RADIUS * tile.faceStroke}
        strokeOpacity={tile.faceStrokeOpacity}
        style={{ stroke: side }}
      />
      <polyline
        points={formatLitEdges(corners)}
        fill="none"
        strokeWidth={HEX_RADIUS * tile.litEdge}
        strokeOpacity={tile.litEdgeOpacity}
        style={{ stroke: edge }}
      />
    </>
  );
}
