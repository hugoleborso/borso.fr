import { deriveCalendarDay } from '@domain/calendar-day.core';
import { parseCardId, type ReviewOutcome } from '@domain/review-event.core';
import { shuffleCardChoices } from './seeded-order.core';
import type { MovesStep, TrainingCard, TrainingStep } from './training-card.types';
import { playLineMove, selectFenAfterMove } from './training-line.utils';
import type {
  PlayMoveAnswer,
  TrainingMachine,
  TrainingMachineOptions,
  TrainingSessionStart,
  TrainingSnapshot,
} from './training-machine.types';
import {
  hasNothingToRead,
  INITIAL_SNAPSHOT,
  isLastStep,
  selectFenBeforeIntro,
  selectQuestion,
  selectQuestionFen,
  type TrainingQuestion,
  UNANSWERED_STEP,
} from './training-snapshot.core';

export const BOARD_MOVE_DELAY_MILLISECONDS = 450;
export const MOVE_ON_DELAY_MILLISECONDS = 900;
export const WRONG_MOVE_SHOWN_MILLISECONDS = 700;

const PLIES_PER_TURN = 2;

interface QueuedCard {
  card: TrainingCard;
  isReturn: boolean;
}

interface TrainingRun {
  session: TrainingSessionStart;
  queue: QueuedCard[];
  missedStep: TrainingStep | null;
  playedMoveCount: number;
}

const IDLE_RUN: TrainingRun = {
  session: { skill: 'tactics', cards: [], seed: '' },
  queue: [],
  missedStep: null,
  playedMoveCount: 0,
};

type AnsweredStep = Pick<
  TrainingSnapshot,
  'fen' | 'isBoardMoving' | 'chosenId' | 'wrongSquare' | 'wrongMoveUci' | 'answerMoveUci'
>;

// @FollowsBlueprint state-machine-module
export function createTrainingMachine(options: TrainingMachineOptions): TrainingMachine {
  let run = IDLE_RUN;
  let snapshot: TrainingSnapshot = INITIAL_SNAPSHOT;
  const listeners = new Set<() => void>();

  function publish(change: Partial<TrainingSnapshot>): void {
    snapshot = { ...snapshot, ...change };
    for (const listener of listeners) listener();
  }

  function scheduleUnlessChanged(callback: () => void, delayMilliseconds: number): void {
    const scheduledSnapshot = snapshot;
    options.scheduleTimeout(() => {
      if (snapshot === scheduledSnapshot) callback();
    }, delayMilliseconds);
  }

  function complete(): void {
    options.recordProductEvent({
      name: 'training_session_completed',
      skill: run.session.skill,
      cardCount: snapshot.cardCount,
      recalledCount: snapshot.outcomes.filter((outcome) => outcome === 'recalled').length,
    });
    publish({ phase: 'completed', card: null });
  }

  function askNextCard(): void {
    const next = run.queue.shift();
    if (next === undefined) {
      complete();
      return;
    }
    const askNumber = snapshot.askNumber + 1;
    const introMoveUci = next.card.board?.introMoveUci ?? null;
    const questionFen = selectQuestionFen(next.card);
    run.missedStep = null;
    run.playedMoveCount = 0;
    publish({
      ...UNANSWERED_STEP,
      card: shuffleCardChoices(next.card, `${run.session.seed}:${askNumber}`),
      askNumber,
      isReturn: next.isReturn,
      stepIndex: 0,
      fen: selectFenBeforeIntro(next.card),
      isBoardMoving: introMoveUci !== null,
      cardOutcome: null,
      gainedPoints: 0,
    });
    if (introMoveUci === null) return;
    scheduleUnlessChanged(() => {
      publish({ fen: questionFen, isBoardMoving: false });
    }, BOARD_MOVE_DELAY_MILLISECONDS);
  }

  function storeAnswer(card: TrainingCard, outcome: ReviewOutcome): void {
    const reviewedAt = options.readNow();
    options.storeReviewEvent({
      id: options.buildEventId(),
      cardId: card.cardId,
      outcome,
      reviewedAt: reviewedAt.toISOString(),
      calendarDay: deriveCalendarDay(reviewedAt, options.readUtcOffsetMinutes()),
      deviceId: options.readDeviceId(),
      receivedAt: null,
    });
    const cardKind = parseCardId(card.cardId)?.kind;
    if (cardKind === undefined) return;
    options.recordProductEvent({ name: 'card_reviewed', cardKind, outcome });
  }

  function settleRecalledCard(card: TrainingCard): Partial<TrainingSnapshot> {
    const combo = snapshot.combo + 1;
    const gainedPoints = options.selectCardPoints(card, combo);
    return {
      combo,
      bestCombo: Math.max(snapshot.bestCombo, combo),
      gainedPoints,
      points: snapshot.points + gainedPoints,
    };
  }

  function settleMissedCard(card: TrainingCard, step: TrainingStep): Partial<TrainingSnapshot> {
    run.queue.push({ card, isReturn: true });
    return { combo: 0, missedAnswers: [...snapshot.missedAnswers, { card, step }] };
  }

  function settleCard(card: TrainingCard): Partial<TrainingSnapshot> {
    const { missedStep } = run;
    const cardOutcome: ReviewOutcome = missedStep === null ? 'recalled' : 'missed';
    if (snapshot.isReturn) {
      if (cardOutcome === 'recalled') options.storeReturnFind(card.cardId);
      return { cardOutcome };
    }
    storeAnswer(card, cardOutcome);
    const dailyGoal = options.readDailyGoal();
    return {
      ...(missedStep === null ? settleRecalledCard(card) : settleMissedCard(card, missedStep)),
      cardOutcome,
      outcomes: [...snapshot.outcomes, cardOutcome],
      dailyGoal,
      isGoalJustReached: dailyGoal.isReached && !snapshot.dailyGoal.isReached,
    };
  }

  function answerStep(
    card: TrainingCard,
    step: TrainingStep,
    stepOutcome: ReviewOutcome,
    answer: Partial<AnsweredStep>,
  ): void {
    const isLast = isLastStep(snapshot);
    const isMovingOnAlone = stepOutcome === 'recalled' && hasNothingToRead(card, step, isLast);
    if (stepOutcome === 'missed') run.missedStep ??= step;
    publish({
      ...answer,
      ...(isLast ? settleCard(card) : {}),
      phase: 'answered',
      stepOutcome,
      isMovingOnAlone,
    });
    if (isMovingOnAlone) scheduleUnlessChanged(advance, MOVE_ON_DELAY_MILLISECONDS);
  }

  function readOpenQuestion(): TrainingQuestion | null {
    const { card, phase, stepIndex, isBoardMoving } = snapshot;
    return phase !== 'asking' || isBoardMoving ? null : selectQuestion(card, stepIndex);
  }

  function selectRevealedMove(step: MovesStep): Pick<AnsweredStep, 'fen' | 'answerMoveUci'> {
    const answerMoveUci = step.solutionUci[run.playedMoveCount] ?? null;
    return { fen: selectFenAfterMove(snapshot.fen, answerMoveUci), answerMoveUci };
  }

  function correctWrongMove(
    card: TrainingCard,
    step: MovesStep,
    wrongMoveUci: string,
    fenAfterWrongMove: string,
  ): void {
    const revealedMove = selectRevealedMove(step);
    answerStep(card, step, 'missed', {
      fen: fenAfterWrongMove,
      isBoardMoving: true,
      wrongMoveUci,
    });
    scheduleUnlessChanged(() => {
      publish({ ...revealedMove, isBoardMoving: false });
    }, WRONG_MOVE_SHOWN_MILLISECONDS);
  }

  function playOpponentReply(step: MovesStep, fenAfterMove: string): void {
    const replyUci = step.solutionUci[run.playedMoveCount + 1];
    run.playedMoveCount += PLIES_PER_TURN;
    publish({ fen: fenAfterMove, isBoardMoving: true });
    scheduleUnlessChanged(() => {
      publish({ fen: selectFenAfterMove(fenAfterMove, replyUci), isBoardMoving: false });
    }, BOARD_MOVE_DELAY_MILLISECONDS);
  }

  function playMove(uci: string): PlayMoveAnswer {
    const question = readOpenQuestion();
    const move = playLineMove(snapshot.fen, uci);
    if (question?.step.kind !== 'moves' || move === null) return 'refused';
    const { card, step } = question;
    const isInTheLine = uci === step.solutionUci[run.playedMoveCount];
    const isLastMove = run.playedMoveCount + PLIES_PER_TURN >= step.solutionUci.length;
    const isAcceptedFirstMove =
      run.playedMoveCount === 0 && step.acceptedFirstMovesUci.includes(uci);
    if (!isInTheLine && !isAcceptedFirstMove && !move.isCheckmate) {
      correctWrongMove(card, step, uci, move.fenAfter);
      return 'accepted';
    }
    if (isInTheLine && !isLastMove) {
      playOpponentReply(step, move.fenAfter);
      return 'accepted';
    }
    answerStep(card, step, 'recalled', { fen: move.fenAfter });
    return 'accepted';
  }

  function chooseAnswer(choiceId: string): void {
    const question = readOpenQuestion();
    if (question?.step.kind !== 'choice') return;
    const outcome: ReviewOutcome = choiceId === question.step.answerId ? 'recalled' : 'missed';
    answerStep(question.card, question.step, outcome, { chosenId: choiceId });
  }

  function tapSquare(square: string): void {
    const question = readOpenQuestion();
    if (question?.step.kind !== 'squares' || snapshot.foundSquares.includes(square)) return;
    const { card, step } = question;
    if (!step.answerSquares.includes(square)) {
      answerStep(card, step, 'missed', { wrongSquare: square });
      return;
    }
    publish({ foundSquares: [...snapshot.foundSquares, square] });
    if (snapshot.foundSquares.length === step.answerSquares.length) {
      answerStep(card, step, 'recalled', {});
    }
  }

  function showAnswer(): void {
    const question = readOpenQuestion();
    if (question === null) return;
    if (question.step.kind === 'moves') {
      answerStep(question.card, question.step, 'missed', selectRevealedMove(question.step));
      return;
    }
    answerStep(question.card, question.step, 'missed', {});
  }

  function askNextStep({ card, step }: TrainingQuestion): void {
    run.playedMoveCount = 0;
    publish({
      ...UNANSWERED_STEP,
      stepIndex: snapshot.stepIndex + 1,
      fen: step.kind === 'moves' ? selectQuestionFen(card) : snapshot.fen,
    });
  }

  function advance(): void {
    if (snapshot.phase === 'goal-reached') {
      askNextCard();
      return;
    }
    if (snapshot.phase !== 'answered') return;
    const nextQuestion = selectQuestion(snapshot.card, snapshot.stepIndex + 1);
    if (nextQuestion !== null) {
      askNextStep(nextQuestion);
      return;
    }
    if (snapshot.isGoalJustReached) {
      publish({ phase: 'goal-reached', isGoalJustReached: false });
      return;
    }
    askNextCard();
  }

  function start(session: TrainingSessionStart): void {
    run = {
      ...IDLE_RUN,
      session,
      queue: session.cards.map((card) => ({ card, isReturn: false })),
    };
    snapshot = {
      ...INITIAL_SNAPSHOT,
      cardCount: session.cards.length,
      dailyGoal: options.readDailyGoal(),
    };
    if (session.cards.length === 0) {
      publish({ phase: 'completed' });
      return;
    }
    options.recordProductEvent({ name: 'training_session_started', skill: session.skill });
    askNextCard();
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    start,
    playMove,
    chooseAnswer,
    tapSquare,
    showAnswer,
    advance,
  };
}
