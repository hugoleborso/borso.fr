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
  isLastMoveLanding: boolean;
}

export interface ReplayView {
  fen: string;
  leadingSquares: string[];
  arrows: ReplayArrowTargets | null;
}

const WAITING_ARROWS: ReplayArrowTargets = {
  previousPosition: null,
  nextPosition: null,
  isLastMoveLanding: false,
};

function selectReplayFen(movesUci: readonly string[], position: number): string {
  return listLineMoves(STARTING_FEN, movesUci.slice(0, position)).at(-1)?.fenAfter ?? STARTING_FEN;
}

function selectArrowTargets(position: number, moveCount: number): ReplayArrowTargets {
  return {
    previousPosition: position === 0 ? null : position - 1,
    nextPosition: position === moveCount ? null : position + 1,
    isLastMoveLanding: false,
  };
}

export function selectLandedStep({ card, askNumber }: TrainingSnapshot): ReplayStep {
  return { askNumber, position: card?.board?.movesFromStartUci?.length ?? 0 };
}

// @FollowsBlueprint core-view-projection
export function selectReplayView(snapshot: TrainingSnapshot, step: ReplayStep | null): ReplayView {
  const { card, fen, isBoardMoving, phase, askNumber } = snapshot;
  const movesUci = card?.board?.movesFromStartUci;
  if (movesUci === undefined) return { fen, leadingSquares: [], arrows: null };
  if (isBoardMoving) return { fen, leadingSquares: [], arrows: WAITING_ARROWS };
  const moveCount = movesUci.length;
  const cardView = { fen, leadingSquares: selectLastMoveSquares(movesUci) };
  if (phase !== 'asking') return { ...cardView, arrows: null };
  if (step?.askNumber !== askNumber) {
    return { ...cardView, arrows: { ...WAITING_ARROWS, isLastMoveLanding: true } };
  }
  const { position } = step;
  return {
    fen: position === moveCount ? fen : selectReplayFen(movesUci, position),
    leadingSquares: selectLastMoveSquares(movesUci.slice(0, position)),
    arrows: selectArrowTargets(position, moveCount),
  };
}
