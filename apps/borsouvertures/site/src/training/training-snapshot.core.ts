import type { MovesStep, TrainingCard, TrainingStep } from './training-card.types';
import { selectFenAfterMove } from './training-line.utils';
import type { AnsweredStep, TrainingSnapshot } from './training-machine.types';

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

export interface TrainingQuestion {
  card: TrainingCard;
  step: TrainingStep;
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

export function isLastStep(snapshot: TrainingSnapshot): boolean {
  return snapshot.stepIndex + 1 === snapshot.card?.steps.length;
}

export function selectFenBeforeIntro(card: TrainingCard): string {
  return card.board?.fen ?? EMPTY_BOARD_FEN;
}

export function selectQuestionFen(card: TrainingCard): string {
  return selectFenAfterMove(selectFenBeforeIntro(card), card.board?.introMoveUci ?? null);
}

export function selectRevealedMove(
  { fen, playedMovesUci }: TrainingSnapshot,
  step: MovesStep,
): Pick<AnsweredStep, 'fen' | 'answerMoveUci'> {
  const answerMoveUci = step.solutionUci[playedMovesUci.length] ?? null;
  return { fen: selectFenAfterMove(fen, answerMoveUci), answerMoveUci };
}

export function hasNothingToRead(card: TrainingCard, step: TrainingStep, isLast: boolean): boolean {
  return step.feedback === null && !(isLast && card.explanation !== null);
}
