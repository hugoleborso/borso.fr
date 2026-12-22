import type { TrainingCard, TrainingStep } from './training-card.types';
import { selectFenAfterMove } from './training-line.utils';
import type { TrainingSnapshot } from './training-machine.types';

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

// @FollowsBlueprint core-view-projection
export function selectAskedStep(snapshot: TrainingSnapshot): TrainingStep | null {
  return snapshot.card?.steps[snapshot.stepIndex] ?? null;
}

export function isLastStep(snapshot: TrainingSnapshot): boolean {
  return snapshot.stepIndex + 1 === snapshot.card?.steps.length;
}

export function selectQuestionFen(card: TrainingCard): string {
  const { board } = card;
  return board === null ? EMPTY_BOARD_FEN : selectFenAfterMove(board.fen, board.introMoveUci);
}

export function hasNothingToRead(card: TrainingCard, step: TrainingStep, isLast: boolean): boolean {
  return step.feedback === null && !(isLast && card.explanation !== null);
}
