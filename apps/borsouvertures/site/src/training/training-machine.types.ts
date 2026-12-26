import type { CardId, ReviewEvent, ReviewOutcome } from '@domain/review-event.core';
import type { ProductEvent } from '@/observability/error-reporting.core';
import type { Skill, TrainingCard, TrainingStep } from './training-card.types';

export type TrainingPhase = 'idle' | 'asking' | 'answered' | 'goal-reached' | 'completed';

export type PlayMoveAnswer = 'accepted' | 'refused';

export interface DailyGoal {
  points: number;
  goal: number;
  isReached: boolean;
}

export interface MissedAnswer {
  card: TrainingCard;
  step: TrainingStep;
}

export interface TrainingSnapshot {
  phase: TrainingPhase;
  card: TrainingCard | null;
  askNumber: number;
  isReturn: boolean;
  stepIndex: number;
  fen: string;
  isBoardMoving: boolean;
  stepOutcome: ReviewOutcome | null;
  cardOutcome: ReviewOutcome | null;
  isMovingOnAlone: boolean;
  chosenId: string | null;
  foundSquares: readonly string[];
  wrongSquare: string | null;
  wrongMoveUci: string | null;
  answerMoveUci: string | null;
  playedMovesUci: readonly string[];
  cardCount: number;
  outcomes: readonly ReviewOutcome[];
  missedAnswers: readonly MissedAnswer[];
  gainedPoints: number;
  points: number;
  combo: number;
  bestCombo: number;
  dailyGoal: DailyGoal;
  isGoalJustReached: boolean;
}

export type AnsweredStep = Pick<
  TrainingSnapshot,
  | 'fen'
  | 'isBoardMoving'
  | 'chosenId'
  | 'wrongSquare'
  | 'wrongMoveUci'
  | 'answerMoveUci'
  | 'playedMovesUci'
>;

export interface TrainingSessionStart {
  skill: Skill;
  cards: readonly TrainingCard[];
  seed: string;
}

interface QueuedCard {
  card: TrainingCard;
  isReturn: boolean;
}

export interface TrainingRun {
  session: TrainingSessionStart;
  queue: QueuedCard[];
  missedStep: TrainingStep | null;
}

export interface TrainingMachineOptions {
  readNow: () => Date;
  readUtcOffsetMinutes: () => number;
  readDeviceId: () => string;
  buildEventId: () => string;
  storeReviewEvent: (event: ReviewEvent) => void;
  storeReturnFind: (cardId: CardId) => void;
  recordProductEvent: (event: ProductEvent) => void;
  scheduleTimeout: (callback: () => void, delayMilliseconds: number) => void;
  selectCardPoints: (card: TrainingCard, combo: number) => number;
  readDailyGoal: () => DailyGoal;
  isMotionReduced: () => boolean;
}

// @FollowsBlueprint domain-types-module
export interface TrainingMachine {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => TrainingSnapshot;
  start: (session: TrainingSessionStart) => void;
  playMove: (uci: string) => PlayMoveAnswer;
  playQueuedMove: (uci: string) => PlayMoveAnswer;
  chooseAnswer: (choiceId: string) => void;
  tapSquare: (square: string) => void;
  showAnswer: () => void;
  advance: () => void;
}
