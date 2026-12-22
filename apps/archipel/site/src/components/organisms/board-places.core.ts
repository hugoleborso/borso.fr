import type { Point } from '@site/lib/board/board-geometry.core';
import type { BoardLayout, EdgeLayout, TileLayout } from '@site/lib/board/board-layout.core';
import type { BoardAddress } from '@site/lib/board/board-targets.core';
import type { RefusedSpot } from '@site/lib/refused-spot.core';

function requireLaidOut<TValue>(entries: ReadonlyMap<number, TValue>, id: number): TValue {
  const value = entries.get(id);
  if (value === undefined) throw new RangeError(`Nothing laid out at ${id}`);
  return value;
}

// @FollowsBlueprint utils-geometry
export function requireVertexPoint(layout: BoardLayout, vertex: number): Point {
  return requireLaidOut(layout.vertices, vertex);
}

export function requireEdgeLayout(layout: BoardLayout, edge: number): EdgeLayout {
  return requireLaidOut(layout.edges, edge);
}

export function requireTileLayout(layout: BoardLayout, tile: number): TileLayout {
  const laid = layout.tiles[tile];
  if (laid === undefined) throw new RangeError(`No tile ${tile} on this board`);
  return laid;
}

export function locateAddress(layout: BoardLayout, address: BoardAddress): Point {
  switch (address.kind) {
    case 'vertex':
      return requireVertexPoint(layout, address.vertex);
    case 'edge':
      return requireEdgeLayout(layout, address.edge).middle;
    case 'tile':
      return requireTileLayout(layout, address.tile).centre;
  }
}

export function locateSpot(layout: BoardLayout, spot: RefusedSpot | null): Point | null {
  if (spot === null) return null;
  if (spot.kind === 'vertex') return layout.vertices.get(spot.vertex) ?? null;
  return layout.edges.get(spot.edge)?.middle ?? null;
}
