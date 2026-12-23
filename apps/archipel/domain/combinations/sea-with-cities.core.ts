import type { VertexId } from '../board/board.types';
import { requireVertex } from '../board/board-graph.core';
import type { GameState } from '../game-state.types';
import { BLOCKER_KINDS, type BlockerKind } from '../sea/sea.types';

type BlockersOnTable = Pick<GameState, 'board' | 'blocker'> & {
  readonly sea: Pick<NonNullable<GameState['sea']>, 'pirate'> | null;
};

// @FollowsBlueprint core-decision
export function listBlockersBeside(state: BlockersOnTable, vertex: VertexId): BlockerKind[] {
  const tiles = requireVertex(state.board, vertex).tiles;
  return BLOCKER_KINDS.filter((kind) =>
    tiles.some((tile) => tile === (kind === 'blocker' ? state.blocker : state.sea?.pirate)),
  );
}
