import type { BoardContent } from '@domain/board.types';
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

export function removeBoard(
  known: KnownBoards | undefined,
  boardId: string,
): KnownBoards | undefined {
  if (known === undefined) return undefined;
  return { ...known, boards: known.boards.filter(({ id }) => id !== boardId) };
}

export function findDraft(known: KnownBoards | undefined, boardId: string): BoardContent | null {
  return known?.boards.find(({ id }) => id === boardId)?.draft ?? null;
}

export function writeDraft(
  known: KnownBoards | undefined,
  boardId: string,
  draft: BoardContent | null,
): KnownBoards | undefined {
  if (known === undefined) return undefined;
  return {
    ...known,
    boards: known.boards.map((board) => (board.id === boardId ? { ...board, draft } : board)),
  };
}

export type DraftRequest = 'save' | 'propose';

export interface UnsavedDraft {
  readonly attemptId: string;
  readonly content: BoardContent;
  readonly request: DraftRequest;
  readonly stored: BoardContent | null;
  readonly failure: unknown;
}

type DraftAttempt = Pick<UnsavedDraft, 'attemptId' | 'content' | 'request'>;

export function startAttempt(
  previous: UnsavedDraft | null | undefined,
  attempt: DraftAttempt,
  shown: BoardContent | null,
): UnsavedDraft {
  const isPreviousInFlight = previous?.failure === null;
  return { ...attempt, stored: isPreviousInFlight ? previous.stored : shown, failure: null };
}

export function settleAttempt(
  unsaved: UnsavedDraft | null | undefined,
  attemptId: string,
  stored: BoardContent | null,
): UnsavedDraft | null {
  if (!unsaved || unsaved.attemptId === attemptId) return null;
  return { ...unsaved, stored };
}
