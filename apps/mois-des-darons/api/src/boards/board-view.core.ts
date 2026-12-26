import type { BoardContent, VersionOutcome } from '@domain/board.types';

export interface StoredBoard {
  readonly id: string;
  readonly authorId: string;
  readonly authorPseudo: string;
  readonly draft: BoardContent | null;
}

export interface StoredVersion {
  readonly id: string;
  readonly boardId: string;
  readonly content: BoardContent | null;
  readonly submittedAt: Date;
  readonly outcome: VersionOutcome | null;
}

export interface BoardReader {
  readonly memberId: string;
  readonly isAdmin: boolean;
}

export interface BoardView {
  readonly id: string;
  readonly author: { readonly memberId: string; readonly pseudo: string };
  readonly published: BoardContent | null;
  readonly waiting: { readonly versionId: string; readonly content: BoardContent } | null;
  readonly draft: BoardContent | null;
  readonly isLastVersionRefused: boolean;
}

export type BoardReading =
  | { readonly kind: 'visible'; readonly board: BoardView }
  | { readonly kind: 'hidden' }
  | { readonly kind: 'unreadable' };

export interface BoardListReading {
  readonly boards: readonly BoardView[];
  readonly unreadableIds: readonly string[];
  readonly conflictingCount: number;
}

function selectWithOutcome(
  versions: readonly StoredVersion[],
  outcome: VersionOutcome | null,
): readonly StoredVersion[] {
  return versions.filter((version) => version.outcome === outcome);
}

function isLastVersionRefused(versions: readonly StoredVersion[]): boolean {
  if (selectWithOutcome(versions, null).length > 0) return false;
  const accepted = selectWithOutcome(versions, 'accepted');
  return selectWithOutcome(versions, 'refused').some((refused) =>
    accepted.every((version) => version.submittedAt < refused.submittedAt),
  );
}

// @FollowsBlueprint core-view-hiding-what-only-one-reader-may-see
export function projectBoard(
  board: StoredBoard,
  versions: readonly StoredVersion[],
  reader: BoardReader,
): BoardReading {
  const versionsOfBoard = versions.filter((version) => version.boardId === board.id);
  const [accepted] = selectWithOutcome(versionsOfBoard, 'accepted');
  const [submitted] = selectWithOutcome(versionsOfBoard, null);
  if (board.draft === null || accepted?.content === null || submitted?.content === null) {
    return { kind: 'unreadable' };
  }

  const isAuthor = board.authorId === reader.memberId;
  const published = accepted?.content ?? null;
  const waiting =
    submitted !== undefined && (isAuthor || reader.isAdmin)
      ? { versionId: submitted.id, content: submitted.content }
      : null;
  if (!isAuthor && published === null && waiting === null) return { kind: 'hidden' };
  return {
    kind: 'visible',
    board: {
      id: board.id,
      author: { memberId: board.authorId, pseudo: board.authorPseudo },
      published,
      waiting,
      draft: isAuthor ? board.draft : null,
      isLastVersionRefused: isAuthor && isLastVersionRefused(versionsOfBoard),
    },
  };
}

function countConflictingBoards(versions: readonly StoredVersion[]): number {
  const conflictingBoardIds = [null, 'accepted' as const].flatMap((outcome) => {
    const boardIds = selectWithOutcome(versions, outcome).map((version) => version.boardId);
    return boardIds.filter((boardId, index) => boardIds.indexOf(boardId) !== index);
  });
  return new Set(conflictingBoardIds).size;
}

export function projectBoardList(
  boards: readonly StoredBoard[],
  versions: readonly StoredVersion[],
  reader: BoardReader,
): BoardListReading {
  const readings = boards.map((board) => ({
    id: board.id,
    reading: projectBoard(board, versions, reader),
  }));
  return {
    boards: readings.flatMap(({ reading }) => (reading.kind === 'visible' ? [reading.board] : [])),
    unreadableIds: readings
      .filter(({ reading }) => reading.kind === 'unreadable')
      .map(({ id }) => id),
    conflictingCount: countConflictingBoards(versions),
  };
}
