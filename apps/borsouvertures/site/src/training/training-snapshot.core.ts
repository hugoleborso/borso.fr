import { isOnlyPieceWrong } from '@/decks/card.core';
import type { MovesStep, StepHiddenMoves, TrainingCard, TrainingStep } from './training-card.types';
import { listLineMoves, playLineMove, selectFenAfterMove } from './training-line.utils';
import type { AnsweredStep, TrainingRun, TrainingSnapshot } from './training-machine.types';

export const PLIES_PER_TURN = 2;
const EMPTY_BOARD_FEN = '8/8/8/8/8/8/8/8 w - - 0 1';

export const UNANSWERED_STEP = {
  phase: 'asking',
  isBoardMoving: false,
  stepOutcome: null,
  isMovingOnAlone: false,
  chosenId: null,
  foundSquares: [],
  wrongSquare: null,
  wrongMoveUci: null,
  answerMoveUci: null,
} as const satisfies Partial<TrainingSnapshot>;

export const INITIAL_SNAPSHOT: TrainingSnapshot = {
  ...UNANSWERED_STEP,
  phase: 'idle',
  card: null,
  askNumber: 0,
  isReturn: false,
  stepIndex: 0,
  fen: EMPTY_BOARD_FEN,
  cardOutcome: null,
  playedMovesUci: [],
  cardCount: 0,
  outcomes: [],
  missedAnswers: [],
  gainedPoints: 0,
  points: 0,
  combo: 0,
  bestCombo: 0,
  dailyGoal: { points: 0, goal: 0, isReached: false },
  isGoalJustReached: false,
};

export const IDLE_RUN: TrainingRun = {
  session: { skill: 'tactics', cards: [], seed: '' },
  queue: [],
  missedStep: null,
};

export interface TrainingQuestion {
  card: TrainingCard;
  step: TrainingStep;
}

export interface HiddenMovesReplay {
  fen: string;
  laterFens: readonly string[];
}

// @FollowsBlueprint core-view-projection
export function selectQuestion(
  card: TrainingCard | null,
  stepIndex: number,
): TrainingQuestion | null {
  if (card === null) return null;
  const step = card.steps[stepIndex];
  return step === undefined ? null : { card, step };
}

export function selectAskedStep(snapshot: TrainingSnapshot): TrainingStep | null {
  return selectQuestion(snapshot.card, snapshot.stepIndex)?.step ?? null;
}

function listExpectedMoves(playedMovesUci: readonly string[], step: MovesStep): string[] {
  const playedCount = playedMovesUci.length;
  const lineMoves = step.solutionUci.slice(playedCount, playedCount + 1);
  return playedCount === 0 ? [...lineMoves, ...step.acceptedFirstMovesUci] : lineMoves;
}

export function isLastStep(snapshot: TrainingSnapshot): boolean {
  return snapshot.stepIndex + 1 === snapshot.card?.steps.length;
}

export function selectFenBeforeIntro(card: TrainingCard): string {
  return card.board?.fen ?? EMPTY_BOARD_FEN;
}

export function selectQuestionFen(card: TrainingCard): string {
  return selectFenAfterMove(selectFenBeforeIntro(card), card.board?.introMoveUci ?? null);
}

export function isRightMove(
  { fen, playedMovesUci }: TrainingSnapshot,
  step: MovesStep,
  uci: string,
): boolean {
  return (
    listExpectedMoves(playedMovesUci, step).includes(uci) ||
    playLineMove(fen, uci)?.isCheckmate === true
  );
}

export function isReplyDue(
  { playedMovesUci }: TrainingSnapshot,
  { solutionUci }: MovesStep,
  uci: string,
): boolean {
  const playedCount = playedMovesUci.length;
  return uci === solutionUci[playedCount] && playedCount + PLIES_PER_TURN < solutionUci.length;
}

export function isOnlyPieceMissing(snapshot: TrainingSnapshot, uci: string): boolean {
  const step = selectAskedStep(snapshot);
  if (step?.kind !== 'moves' || isRightMove(snapshot, step, uci)) return false;
  return listExpectedMoves(snapshot.playedMovesUci, step).some((expectedUci) =>
    isOnlyPieceWrong(expectedUci, uci),
  );
}

export function selectRevealedMove(
  { fen, playedMovesUci }: TrainingSnapshot,
  step: MovesStep,
): Pick<AnsweredStep, 'fen' | 'answerMoveUci'> {
  const answerMoveUci = step.solutionUci[playedMovesUci.length] ?? null;
  return { fen: selectFenAfterMove(fen, answerMoveUci), answerMoveUci };
}

export function selectHiddenMoves(step: TrainingStep): StepHiddenMoves | null {
  return step.hiddenMoves ?? null;
}

export function selectHiddenMovesReplay(
  fen: string,
  step: TrainingStep,
  isMotionReduced: boolean,
): HiddenMovesReplay {
  const movesUci = selectHiddenMoves(step)?.playedAfterAnswerUci ?? [];
  const laterFens = listLineMoves(fen, movesUci).map(({ fenAfter }) => fenAfter);
  return isMotionReduced ? { fen: laterFens.at(-1) ?? fen, laterFens: [] } : { fen, laterFens };
}

export function hasNothingToRead(card: TrainingCard, step: TrainingStep, isLast: boolean): boolean {
  if (selectHiddenMoves(step) !== null) return false;
  return step.feedback === null && !(isLast && card.explanation !== null);
}

export interface SquareCount {
  found: number;
  total: number;
}

export function selectSquareCount(
  step: TrainingStep,
  { foundSquares }: Pick<TrainingSnapshot, 'foundSquares'>,
): SquareCount | null {
  if (step.kind !== 'squares' || step.answerSquares.length <= 1) return null;
  return { found: foundSquares.length, total: step.answerSquares.length };
}
