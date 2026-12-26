import { deriveCalendarDay } from '@domain/calendar-day.core';
import { parseCardId, type ReviewOutcome } from '@domain/review-event.core';
import { shuffleCardChoices } from './seeded-order.core';
import type { MovesStep, TrainingCard, TrainingStep } from './training-card.types';
import { playLineMove, selectFenAfterMove } from './training-line.utils';
import type {
  AnsweredStep,
  PlayMoveAnswer,
  TrainingMachine,
  TrainingMachineOptions,
  TrainingSessionStart,
  TrainingSnapshot,
} from './training-machine.types';
import {
  hasNothingToRead,
  IDLE_RUN,
  INITIAL_SNAPSHOT,
  isLastStep,
  selectFenBeforeIntro,
  selectHiddenMovesReplay,
  selectQuestion,
  selectQuestionFen,
  selectRevealedMove,
  type TrainingQuestion,
  UNANSWERED_STEP,
} from './training-snapshot.core';

export const BOARD_MOVE_DELAY_MILLISECONDS = 450;
export const MOVE_ON_DELAY_MILLISECONDS = 900;
export const WRONG_MOVE_SHOWN_MILLISECONDS = 700;
export const HIDDEN_MOVE_DELAY_MILLISECONDS = 700;

const PLIES_PER_TURN = 2;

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
    publish({
      ...UNANSWERED_STEP,
      card: shuffleCardChoices(next.card, `${run.session.seed}:${askNumber}`),
      askNumber,
      isReturn: next.isReturn,
      stepIndex: 0,
      fen: selectFenBeforeIntro(next.card),
      isBoardMoving: introMoveUci !== null,
      cardOutcome: null,
      playedMovesUci: [],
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

  function playHiddenMoves([fen, ...laterFens]: readonly string[]): void {
    if (fen === undefined) return;
    scheduleUnlessChanged(() => {
      publish({ fen, isBoardMoving: laterFens.length > 0 });
      playHiddenMoves(laterFens);
    }, HIDDEN_MOVE_DELAY_MILLISECONDS);
  }

  function answerStep(
    card: TrainingCard,
    step: TrainingStep,
    stepOutcome: ReviewOutcome,
    answer: Partial<AnsweredStep>,
  ): void {
    const isLast = isLastStep(snapshot);
    const isMovingOnAlone = stepOutcome === 'recalled' && hasNothingToRead(card, step, isLast);
    const replay = selectHiddenMovesReplay(snapshot.fen, step, options.isMotionReduced());
    if (stepOutcome === 'missed') run.missedStep ??= step;
    publish({
      fen: replay.fen,
      isBoardMoving: replay.laterFens.length > 0,
      ...answer,
      ...(isLast ? settleCard(card) : {}),
      phase: 'answered',
      stepOutcome,
      isMovingOnAlone,
    });
    playHiddenMoves(replay.laterFens);
    if (isMovingOnAlone) scheduleUnlessChanged(advance, MOVE_ON_DELAY_MILLISECONDS);
  }

  function readOpenQuestion(): TrainingQuestion | null {
    const { card, phase, stepIndex, isBoardMoving } = snapshot;
    return phase !== 'asking' || isBoardMoving ? null : selectQuestion(card, stepIndex);
  }

  function correctWrongMove(
    card: TrainingCard,
    step: MovesStep,
    wrongMoveUci: string,
    fenAfterWrongMove: string,
  ): void {
    const revealedMove = selectRevealedMove(snapshot, step);
    answerStep(card, step, 'missed', {
      fen: fenAfterWrongMove,
      isBoardMoving: true,
      wrongMoveUci,
      playedMovesUci: [...snapshot.playedMovesUci, wrongMoveUci],
    });
    scheduleUnlessChanged(() => {
      publish({ ...revealedMove, isBoardMoving: false });
    }, WRONG_MOVE_SHOWN_MILLISECONDS);
  }

  function playOpponentReply(step: MovesStep, fenAfterMove: string): void {
    const turnEnd = snapshot.playedMovesUci.length + PLIES_PER_TURN;
    const playedMovesUci = step.solutionUci.slice(0, turnEnd);
    publish({ fen: fenAfterMove, isBoardMoving: true });
    scheduleUnlessChanged(() => {
      publish({
        fen: selectFenAfterMove(fenAfterMove, playedMovesUci.at(-1)),
        isBoardMoving: false,
        playedMovesUci,
      });
    }, BOARD_MOVE_DELAY_MILLISECONDS);
  }

  function playMove(uci: string): PlayMoveAnswer {
    const question = readOpenQuestion();
    const move = playLineMove(snapshot.fen, uci);
    if (question?.step.kind !== 'moves' || move === null) return 'refused';
    const { card, step } = question;
    const { playedMovesUci } = snapshot;
    const isInTheLine = uci === step.solutionUci[playedMovesUci.length];
    const isLastMove = playedMovesUci.length + PLIES_PER_TURN >= step.solutionUci.length;
    const isAcceptedFirstMove =
      playedMovesUci.length === 0 && step.acceptedFirstMovesUci.includes(uci);
    if (!isInTheLine && !isAcceptedFirstMove && !move.isCheckmate) {
      correctWrongMove(card, step, uci, move.fenAfter);
      return 'accepted';
    }
    if (isInTheLine && !isLastMove) {
      playOpponentReply(step, move.fenAfter);
      return 'accepted';
    }
    answerStep(card, step, 'recalled', {
      fen: move.fenAfter,
      playedMovesUci: [...playedMovesUci, uci],
    });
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
    const { card, step } = question;
    const answer = step.kind === 'moves' ? selectRevealedMove(snapshot, step) : {};
    answerStep(card, step, 'missed', answer);
  }

  function askNextStep({ card, step }: TrainingQuestion): void {
    publish({
      ...UNANSWERED_STEP,
      stepIndex: snapshot.stepIndex + 1,
      ...(step.kind === 'moves' ? { fen: selectQuestionFen(card), playedMovesUci: [] } : {}),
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
