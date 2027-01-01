import type { BoardMark } from '@/components/atoms/board-mark.utils';
import type { BoardMover } from '@/components/atoms/board-gesture.utils';
import type { LineMove } from '@/decks/line-moves.core';
import { uciToSquare } from '@/openings/uciSquare.utils';
import {
  type CurrentLine,
  type LineMoveResult,
  type LinePassPhase,
  type LinePassSnapshot,
  listReaderMoves,
} from './line-pass-machine.utils';

const PHASES_WITH_A_FREE_BOARD: ReadonlySet<LinePassPhase> = new Set([
  'opponent-moving',
  'asking',
  'correcting',
]);

export type TurnPrompt = 'opponent-moving' | 'your-move' | 'none';

const TURN_PROMPT_BY_PHASE: Record<LinePassPhase, TurnPrompt> = {
  idle: 'none',
  'opponent-moving': 'opponent-moving',
  asking: 'your-move',
  'wrong-shown': 'none',
  correcting: 'none',
  pausing: 'none',
  'line-ended': 'none',
  completed: 'none',
};

// @FollowsBlueprint core-view-projection
export function selectPassPosition(
  { prepared, pass }: CurrentLine,
  { phase }: Pick<LinePassSnapshot, 'phase'>,
): number {
  const readerMoves = listReaderMoves(prepared);
  const playedCount = readerMoves.filter((move) => move.plyIndex < pass.ply).length;
  return phase === 'pausing' ? playedCount : Math.min(playedCount + 1, readerMoves.length);
}

export function isLineEnded({ phase }: LinePassSnapshot): boolean {
  return phase === 'line-ended';
}

export function selectTurnPrompt({ phase }: LinePassSnapshot): TurnPrompt {
  return TURN_PROMPT_BY_PHASE[phase];
}

export function isLineMoveKept(result: LineMoveResult): boolean {
  return result === 'played';
}

export function countKnownMoves({ prepared, pass }: CurrentLine): number {
  return listReaderMoves(prepared).length - pass.missedPlies.length;
}

export function selectPassMover({ phase, current }: LinePassSnapshot): BoardMover {
  if (current === null) return 'none';
  const { side } = current.prepared.deck;
  return PHASES_WITH_A_FREE_BOARD.has(phase) ? side : 'none';
}

export function selectOpponentMove({ prepared, pass }: CurrentLine): LineMove | null {
  const { deck, moves } = prepared;
  return (
    moves
      .slice(0, pass.ply + 1)
      .reverse()
      .find((move) => move.mover !== deck.side) ?? null
  );
}

function selectGivenMove({ phase, asked }: LinePassSnapshot): LineMove | null {
  if (asked === null) return null;
  const isGiven = phase === 'correcting' || asked.pass.mode === 'guided';
  return isGiven ? asked.move : null;
}

function findLastPlayedMove({ prepared, pass }: CurrentLine): LineMove | null {
  const { deck, moves } = prepared;
  return (
    moves
      .slice(0, pass.ply)
      .reverse()
      .find((move) => move.mover === deck.side) ?? null
  );
}

export function selectShownMove(snapshot: LinePassSnapshot): LineMove | null {
  const { current } = snapshot;
  const isLastMoveKept = current?.pass.mode === 'guided';
  return selectGivenMove(snapshot) ?? (isLastMoveKept ? findLastPlayedMove(current) : null);
}

export function listPassArrows(snapshot: LinePassSnapshot): string[] {
  const givenMove = selectGivenMove(snapshot);
  return givenMove === null ? [] : [givenMove.uci];
}

export function selectPassMark({ shownWrongMoveUci }: LinePassSnapshot): BoardMark | null {
  if (shownWrongMoveUci === null) return null;
  return { tone: 'missed', square: uciToSquare(shownWrongMoveUci) };
}
