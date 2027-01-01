import { selectLastMoveSquares } from '@/explorer/explorer.core';
import type { Side } from '@/state/persistedState.utils';
import { formatLocalizedMove } from './openings/localized-notation.utils';
import type { LocalizedText, TrainingCard, TrainingStep } from './training-card.types';
import { listLineMoves, playLineMove } from './training-line.utils';
import type { TrainingSnapshot } from './training-machine.types';
import { selectQuestionFen } from './training-snapshot.core';

export type AnalysisLineId = 'played' | 'solution';

export interface AnalysisLine {
  id: AnalysisLineId;
  movesUci: readonly string[];
}

export interface AnalysedCard {
  questionFen: string;
  orientation: Side;
  introMovesUci: readonly string[];
  lines: readonly [AnalysisLine, ...AnalysisLine[]];
  openingPosition: number;
}

export interface CardAnalysis {
  movesUci: readonly string[];
  position: number;
}

export interface AnalysisMove {
  position: number;
  notation: LocalizedText;
  isCurrent: boolean;
}

export interface AnalysisView {
  fen: string;
  leadingSquares: string[];
  shownMoves: AnalysisMove[];
}

export const LONGEST_SHOWN_LINE = 8;
const MOVES_SHOWN_BEFORE_THE_NEXT = 4;
const PLIES_PER_TURN = 2;

function isSameLine(first: readonly string[], second: readonly string[]): boolean {
  return first.join() === second.join();
}

function buildAnalysisLines(
  playedMovesUci: readonly string[],
  solutionUci: readonly string[],
): AnalysedCard['lines'] {
  const solution: AnalysisLine = { id: 'solution', movesUci: solutionUci };
  const isSolutionEnough = playedMovesUci.length === 0 || isSameLine(playedMovesUci, solutionUci);
  return isSolutionEnough ? [solution] : [{ id: 'played', movesUci: playedMovesUci }, solution];
}

function countMovesUntilHisLast(playedMovesUci: readonly string[]): number {
  return playedMovesUci.map((_uci, index) => index % PLIES_PER_TURN === 0).lastIndexOf(true) + 1;
}

function findMovesStep(steps: readonly TrainingStep[]) {
  return [...steps].reverse().find((step) => step.kind === 'moves');
}

// @FollowsBlueprint core-view-projection
export function selectAnalysedCard(
  card: TrainingCard,
  { cardOutcome, playedMovesUci }: TrainingSnapshot,
): AnalysedCard | null {
  const { board } = card;
  const step = findMovesStep(card.steps);
  if (cardOutcome === null || board === null || step === undefined) return null;
  return {
    questionFen: selectQuestionFen(card),
    orientation: board.orientation,
    introMovesUci: board.introMoveUci === null ? [] : [board.introMoveUci],
    lines: buildAnalysisLines(playedMovesUci, step.solutionUci),
    openingPosition: countMovesUntilHisLast(playedMovesUci),
  };
}

export function restoreAnalysisLine({ movesUci }: AnalysisLine): CardAnalysis {
  return { movesUci, position: 0 };
}

export function isAnalysisChanged(analysis: CardAnalysis, line: AnalysisLine): boolean {
  return !isSameLine(analysis.movesUci, line.movesUci);
}

export function playAnalysisMove(
  fen: string,
  { movesUci, position }: CardAnalysis,
  uci: string,
): CardAnalysis | null {
  if (playLineMove(fen, uci) === null) return null;
  const isNextMove = movesUci[position] === uci;
  return {
    movesUci: isNextMove ? movesUci : [...movesUci.slice(0, position), uci],
    position: position + 1,
  };
}

function listShownMoves(moves: readonly AnalysisMove[], position: number): AnalysisMove[] {
  const lastStart = Math.max(0, moves.length - LONGEST_SHOWN_LINE);
  const start = Math.min(lastStart, Math.max(0, position - MOVES_SHOWN_BEFORE_THE_NEXT));
  return moves.slice(start, start + LONGEST_SHOWN_LINE);
}

export function selectAnalysisView(
  { questionFen, introMovesUci }: AnalysedCard,
  { movesUci, position }: CardAnalysis,
): AnalysisView {
  const lineMoves = listLineMoves(questionFen, movesUci);
  const moves = lineMoves.map(({ san }, index) => ({
    position: index + 1,
    notation: formatLocalizedMove(san),
    isCurrent: index + 1 === position,
  }));
  return {
    fen: lineMoves[position - 1]?.fenAfter ?? questionFen,
    leadingSquares: selectLastMoveSquares([...introMovesUci, ...movesUci.slice(0, position)]),
    shownMoves: listShownMoves(moves, position),
  };
}
