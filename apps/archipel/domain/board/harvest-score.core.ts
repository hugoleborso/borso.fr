import type { Board, NumberToken, TileFace, VertexId } from './board.types';
import { requireTile, requireVertex } from './board-graph.core';

const PIPS_BY_NUMBER_TOKEN: Readonly<Record<NumberToken, number>> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
};

// @FollowsBlueprint core-lookup-table
export function countPips(face: TileFace): number {
  if (face.kind === 'hidden' || face.numberToken === null) return 0;
  return PIPS_BY_NUMBER_TOKEN[face.numberToken];
}

// @FollowsBlueprint core-decision
export function scoreHarvest(board: Pick<Board, 'tiles' | 'vertices'>, vertex: VertexId): number {
  return requireVertex(board, vertex).tiles.reduce(
    (score, tile) => score + countPips(requireTile(board, tile).face),
    0,
  );
}
