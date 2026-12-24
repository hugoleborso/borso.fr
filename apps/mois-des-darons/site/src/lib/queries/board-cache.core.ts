import type { Board, BoardMember } from './boards.queries';

interface KnownBoards {
  readonly boards: readonly Board[];
  readonly members: readonly BoardMember[];
}

// @FollowsBlueprint core-projection
export function writeBoard(known: KnownBoards | undefined, board: Board): KnownBoards | undefined {
  if (known === undefined) return undefined;
  const isKnown = known.boards.some(({ id }) => id === board.id);
  if (!isKnown) return { ...known, boards: [board, ...known.boards] };
  return {
    ...known,
    boards: known.boards.map((candidate) => (candidate.id === board.id ? board : candidate)),
  };
}
