import { STARTING_FEN } from '@/decks/line-stepper.utils';
import { selectLastMoveSquares } from '@/explorer/explorer.core';
import { listLineMoves } from './training-line.utils';
import type { TrainingSnapshot } from './training-machine.types';

export interface ReplayStep {
  askNumber: number;
  position: number;
}

export interface ReplayArrowTargets {
  previousPosition: number | null;
  nextPosition: number | null;
}

export interface ReplayView {
  fen: string;
  leadingSquares: string[];
  arrows: ReplayArrowTargets | null;
}

const NO_TARGETS: ReplayArrowTargets = { previousPosition: null, nextPosition: null };

function selectReplayPosition(
  { phase, askNumber }: TrainingSnapshot,
  step: ReplayStep | null,
  moveCount: number,
): number {
  const isStepOfThisQuestion = phase === 'asking' && step?.askNumber === askNumber;
  return isStepOfThisQuestion ? step.position : moveCount;
}

function selectReplayFen(movesUci: readonly string[], position: number): string {
  return listLineMoves(STARTING_FEN, movesUci.slice(0, position)).at(-1)?.fenAfter ?? STARTING_FEN;
}

// @FollowsBlueprint core-view-projection
export function selectReplayView(snapshot: TrainingSnapshot, step: ReplayStep | null): ReplayView {
  const { card, fen, isBoardMoving, phase } = snapshot;
  const movesUci = card?.board?.movesFromStartUci;
  if (movesUci === undefined) return { fen, leadingSquares: [], arrows: null };
  if (isBoardMoving) return { fen, leadingSquares: [], arrows: NO_TARGETS };
  const moveCount = movesUci.length;
  const position = selectReplayPosition(snapshot, step, moveCount);
  const arrows = {
    previousPosition: position === 0 ? null : position - 1,
    nextPosition: position === moveCount ? null : position + 1,
  };
  return {
    fen: position === moveCount ? fen : selectReplayFen(movesUci, position),
    leadingSquares: selectLastMoveSquares(movesUci.slice(0, position)),
    arrows: phase === 'asking' ? arrows : null,
  };
}
