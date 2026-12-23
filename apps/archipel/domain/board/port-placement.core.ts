import type { HexCoordinate, Port, PortTrade } from './board.types';
import { type BoardGraph, requireAt, requireEntry } from './board-graph.core';
import { keyOfCoordinate, keyOfCoordinates, listNeighbours, projectCentre } from './hex-grid.core';

export interface CoastSide {
  readonly land: HexCoordinate;
  readonly sea: HexCoordinate;
}

function measureAngleFromIslandCentre(side: CoastSide): number {
  const land = projectCentre(side.land);
  const sea = projectCentre(side.sea);
  return Math.atan2(land.y + sea.y, land.x + sea.x);
}

// @FollowsBlueprint core-projection
export function listCoastSides(island: readonly HexCoordinate[]): CoastSide[] {
  const inside = new Set(island.map(keyOfCoordinate));
  return island
    .flatMap((land) =>
      listNeighbours(land)
        .filter((sea) => !inside.has(keyOfCoordinate(sea)))
        .map((sea) => ({ land, sea })),
    )
    .map((side) => ({ side, angle: measureAngleFromIslandCentre(side) }))
    .toSorted((left, right) => left.angle - right.angle)
    .map(({ side }) => side);
}

export function placePorts(
  island: readonly HexCoordinate[],
  trades: readonly PortTrade[],
  graph: BoardGraph,
  tileIdByKey: ReadonlyMap<string, number>,
): Port[] {
  const coast = listCoastSides(island);
  return trades.map((trade, index): Port => {
    const side = requireAt(coast, Math.floor((index * coast.length) / trades.length));
    const edge = requireAt(
      graph.edges,
      requireEntry(graph.edgeIdBySide, keyOfCoordinates([side.land, side.sea])),
    );
    return {
      tile: requireEntry(tileIdByKey, keyOfCoordinate(side.sea)),
      vertices: edge.vertices,
      trade,
    };
  });
}
