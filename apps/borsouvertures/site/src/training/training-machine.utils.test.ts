import { describe, expect, it } from 'vitest';
import { buildEventId, PHONE } from '@/review/review.test-utils';
import type { TrainingCard } from './training-card.types';
import {
  buildChoiceStep,
  buildHiddenMoves,
  buildMovesStep,
  buildSquaresStep,
  buildTrainingCard,
  buildTrainingDriver,
  ROOKS_ASKED,
  ROOKS_BEFORE_INTRO,
  say,
} from './training-machine.test-utils';
import type { TrainingMachine } from './training-machine.types';
import { createTrainingMachine } from './training-machine.utils';

const AFTER_FIRST_MOVE = 'r3R1k1/5ppp/8/8/8/8/5PPP/4R1K1 b - - 2 2';
const AFTER_WRONG_MOVE = 'r5k1/5ppp/8/8/8/6P1/4RP1P/4R1K1 b - - 0 2';
const AFTER_REPLY = '4r1k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 3';
const AFTER_MATE = '4R1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 3';
const QUEEN_FEN = '7k/8/6K1/8/8/8/8/Q7 w - - 0 1';

function openSession(cards: readonly TrainingCard[]) {
  const driver = buildTrainingDriver();
  const machine = createTrainingMachine(driver.options);
  machine.start({ skill: 'tactics', cards, seed: 'seed' });
  return { ...driver, machine };
}

function queenCard(solutionUci: string[], acceptedFirstMovesUci: string[] = []): TrainingCard {
  return buildTrainingCard('queen', {
    board: { fen: QUEEN_FEN, orientation: 'white', introMoveUci: null, arePiecesHidden: false },
    steps: [buildMovesStep({ solutionUci, acceptedFirstMovesUci })],
  });
}

// @FollowsBlueprint test-pure-unit
describe('a session', () => {
  it('waits idle, then asks its first card and says it started', () => {
    const driver = buildTrainingDriver();
    const machine = createTrainingMachine(driver.options);
    machine.advance();
    machine.showAnswer();
    machine.chooseAnswer('attack');
    machine.tapSquare('a3');
    expect(machine.playMove('e2e4')).toBe('refused');
    expect(machine.getSnapshot()).toMatchObject({ phase: 'idle', card: null, askNumber: 0 });
    driver.dailyGoal.current = { points: 30, goal: 100, isReached: false };
    machine.start({ skill: 'words', cards: [buildTrainingCard('one')], seed: 'seed' });
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'asking',
      askNumber: 1,
      cardCount: 1,
      fen: ROOKS_ASKED,
      isBoardMoving: false,
      isReturn: false,
      stepIndex: 0,
      dailyGoal: { points: 30, goal: 100, isReached: false },
    });
    expect(driver.productEvents).toEqual([{ name: 'training_session_started', skill: 'words' }]);
    expect(driver.pendingTimers).toEqual([]);
  });

  it('is over at once, and starts nothing, when it holds no card', () => {
    const { machine, productEvents } = openSession([]);
    expect(machine.getSnapshot()).toMatchObject({ phase: 'completed', cardCount: 0, card: null });
    expect(productEvents).toEqual([]);
  });

  it('stores one event for a recalled card, moves on alone and completes', () => {
    const { machine, storedEvents, productEvents, pendingTimers, fireNextTimer } = openSession([
      buildTrainingCard('one'),
    ]);
    machine.chooseAnswer('attack');
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'answered',
      stepOutcome: 'recalled',
      cardOutcome: 'recalled',
      chosenId: 'attack',
      isMovingOnAlone: true,
      outcomes: ['recalled'],
      gainedPoints: 10,
      points: 10,
      combo: 1,
      bestCombo: 1,
      isGoalJustReached: false,
    });
    expect(storedEvents).toEqual([
      {
        id: buildEventId(1),
        cardId: 'tactic:one',
        outcome: 'recalled',
        reviewedAt: '2026-01-10T23:30:00.000Z',
        calendarDay: '2026-01-11',
        deviceId: PHONE,
        receivedAt: null,
      },
    ]);
    expect(pendingTimers.map((timer) => timer.delayMilliseconds)).toEqual([900]);
    machine.chooseAnswer('trade');
    expect(machine.getSnapshot().chosenId).toBe('attack');
    fireNextTimer();
    expect(machine.getSnapshot()).toMatchObject({ phase: 'completed', card: null });
    expect(productEvents).toEqual([
      { name: 'training_session_started', skill: 'tactics' },
      { name: 'card_reviewed', cardKind: 'tactic', outcome: 'recalled' },
      { name: 'training_session_completed', skill: 'tactics', cardCount: 1, recalledCount: 1 },
    ]);
  });

  it('drops the timer of a card the reader already left', () => {
    const { machine, fireNextTimer } = openSession([
      buildTrainingCard('one'),
      buildTrainingCard('two'),
    ]);
    machine.chooseAnswer('attack');
    machine.advance();
    fireNextTimer();
    expect(machine.getSnapshot()).toMatchObject({ phase: 'asking', askNumber: 2 });
  });

  it('waits for the reader when there is something to read', () => {
    const { machine, pendingTimers } = openSession([
      buildTrainingCard('one', { explanation: say('Because') }),
    ]);
    machine.chooseAnswer('attack');
    expect(machine.getSnapshot().isMovingOnAlone).toBe(false);
    expect(pendingTimers).toEqual([]);
  });

  it('hands over a card found on its return, and stores no second answer', () => {
    const { machine, storedEvents, returnFinds } = openSession([
      buildTrainingCard('one'),
      buildTrainingCard('two'),
      buildTrainingCard('three'),
    ]);
    machine.chooseAnswer('trade');
    machine.advance();
    machine.chooseAnswer('trade');
    machine.advance();
    machine.chooseAnswer('attack');
    machine.advance();
    expect(returnFinds).toEqual([]);
    machine.chooseAnswer('attack');
    machine.advance();
    machine.chooseAnswer('trade');
    expect(returnFinds).toEqual(['tactic:one']);
    expect(storedEvents).toHaveLength(3);
  });

  it('brings a missed card back once, stores its first answer only and leaves the combo alone', () => {
    const { machine, storedEvents, productEvents } = openSession([
      buildTrainingCard('one'),
      buildTrainingCard('two'),
      buildTrainingCard('three'),
    ]);
    machine.chooseAnswer('trade');
    expect(machine.getSnapshot()).toMatchObject({
      stepOutcome: 'missed',
      cardOutcome: 'missed',
      isMovingOnAlone: false,
      combo: 0,
      gainedPoints: 0,
    });
    expect(machine.getSnapshot().missedAnswers.map(({ card }) => card.cardId)).toEqual([
      'tactic:one',
    ]);
    machine.advance();
    machine.chooseAnswer('attack');
    machine.advance();
    machine.chooseAnswer('attack');
    expect(machine.getSnapshot()).toMatchObject({ gainedPoints: 20, points: 30, combo: 2 });
    machine.advance();
    expect(machine.getSnapshot()).toMatchObject({
      isReturn: true,
      askNumber: 4,
      gainedPoints: 0,
      cardOutcome: null,
      chosenId: null,
      outcomes: ['missed', 'recalled', 'recalled'],
    });
    machine.showAnswer();
    expect(machine.getSnapshot()).toMatchObject({
      cardOutcome: 'missed',
      combo: 2,
      points: 30,
      chosenId: null,
      outcomes: ['missed', 'recalled', 'recalled'],
    });
    machine.advance();
    expect(machine.getSnapshot()).toMatchObject({ phase: 'completed', bestCombo: 2 });
    expect(storedEvents.map((event) => event.outcome)).toEqual(['missed', 'recalled', 'recalled']);
    expect(productEvents.at(-1)).toEqual({
      name: 'training_session_completed',
      skill: 'tactics',
      cardCount: 3,
      recalledCount: 2,
    });
  });

  it('keeps the best combo after a miss, and starts the next session from zero', () => {
    const { machine } = openSession(
      ['one', 'two', 'three', 'four'].map((subject) => buildTrainingCard(subject)),
    );
    for (const answer of ['attack', 'attack', 'wait', 'attack']) {
      machine.chooseAnswer(answer);
      machine.advance();
    }
    expect(machine.getSnapshot()).toMatchObject({ combo: 1, bestCombo: 2 });
    machine.start({ skill: 'tactics', cards: [buildTrainingCard('one')], seed: 'other' });
    expect(machine.getSnapshot()).toMatchObject({
      askNumber: 1,
      points: 0,
      bestCombo: 0,
      outcomes: [],
      missedAnswers: [],
    });
  });

  it('gives the choices another order when a card comes back', () => {
    const { machine } = openSession([buildTrainingCard('one')]);
    const readOrder = () => {
      const step = machine.getSnapshot().card?.steps[0];
      return step?.kind === 'choice' ? step.choices.map((choice) => choice.id) : [];
    };
    const firstOrder = readOrder();
    machine.showAnswer();
    machine.advance();
    expect(readOrder()).not.toEqual(firstOrder);
    expect(readOrder().toSorted()).toEqual(['attack', 'trade', 'wait']);
  });

  it('stores the answer of a card whose kind it does not know, without a product event', () => {
    const { machine, storedEvents, productEvents } = openSession([
      buildTrainingCard('one', { cardId: 'unknown' }),
    ]);
    machine.chooseAnswer('attack');
    expect(storedEvents).toHaveLength(1);
    expect(productEvents).toHaveLength(1);
  });

  it('tells its listeners until they leave', () => {
    const { machine } = openSession([buildTrainingCard('one')]);
    const phases: string[] = [];
    const leave = machine.subscribe(() => phases.push(machine.getSnapshot().phase));
    machine.chooseAnswer('attack');
    leave();
    machine.advance();
    expect(phases).toEqual(['answered']);
  });
});

describe('the daily goal', () => {
  it('stops for one celebration when an answer reaches it', () => {
    const { machine, dailyGoal } = openSession([
      buildTrainingCard('one'),
      buildTrainingCard('two'),
    ]);
    dailyGoal.current = { points: 100, goal: 100, isReached: true };
    machine.chooseAnswer('attack');
    expect(machine.getSnapshot()).toMatchObject({
      isGoalJustReached: true,
      dailyGoal: { points: 100, goal: 100, isReached: true },
    });
    machine.advance();
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'goal-reached',
      isGoalJustReached: false,
      askNumber: 1,
    });
    machine.advance();
    expect(machine.getSnapshot()).toMatchObject({ phase: 'asking', askNumber: 2 });
    machine.chooseAnswer('attack');
    expect(machine.getSnapshot().isGoalJustReached).toBe(false);
    machine.advance();
    expect(machine.getSnapshot().phase).toBe('completed');
  });
});

describe('a card with several steps', () => {
  const plan = buildChoiceStep({ feedback: say('Space') });
  const why = buildChoiceStep({ prompt: say('Why?'), answerId: 'wait' });

  it('asks the why after the right plan is shown, and stays missed', () => {
    const { machine, storedEvents } = openSession([
      buildTrainingCard('one', { steps: [plan, why] }),
    ]);
    machine.chooseAnswer('trade');
    expect(machine.getSnapshot()).toMatchObject({ stepOutcome: 'missed', cardOutcome: null });
    expect(storedEvents).toEqual([]);
    machine.advance();
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'asking',
      stepIndex: 1,
      stepOutcome: null,
      chosenId: null,
      askNumber: 1,
    });
    machine.chooseAnswer('wait');
    expect(machine.getSnapshot()).toMatchObject({ stepOutcome: 'recalled', cardOutcome: 'missed' });
    expect(machine.getSnapshot().missedAnswers[0]?.step.prompt).toEqual(plan.prompt);
    expect(storedEvents.map((event) => event.outcome)).toEqual(['missed']);
  });

  it('names the first missed step when both are missed', () => {
    const { machine } = openSession([buildTrainingCard('one', { steps: [plan, why] })]);
    machine.showAnswer();
    machine.advance();
    machine.showAnswer();
    expect(machine.getSnapshot().missedAnswers.map(({ step }) => step.prompt)).toEqual([
      plan.prompt,
    ]);
  });

  it('is recalled when every step is right, and forgets the misses of the card before', () => {
    const { machine } = openSession([
      buildTrainingCard('one'),
      buildTrainingCard('two', { steps: [plan, why] }),
    ]);
    machine.showAnswer();
    machine.advance();
    machine.chooseAnswer('attack');
    expect(machine.getSnapshot().isMovingOnAlone).toBe(false);
    machine.advance();
    machine.chooseAnswer('wait');
    expect(machine.getSnapshot()).toMatchObject({
      cardOutcome: 'recalled',
      isMovingOnAlone: true,
    });
  });

  it('puts the question back on the board before a second line of moves', () => {
    const { machine, fireNextTimer } = openSession([
      buildTrainingCard('one', { steps: [buildMovesStep(), why, buildMovesStep()] }),
    ]);
    expect(machine.playMove('e2e8')).toBe('accepted');
    fireNextTimer();
    machine.playMove('e1e8');
    machine.advance();
    expect(machine.getSnapshot().fen).toBe(AFTER_MATE);
    machine.chooseAnswer('wait');
    machine.advance();
    expect(machine.getSnapshot().fen).toBe(ROOKS_ASKED);
    expect(machine.playMove('e2e8')).toBe('accepted');
    expect(machine.getSnapshot()).toMatchObject({ phase: 'asking', fen: AFTER_FIRST_MOVE });
  });
});

describe('a step that asks for moves', () => {
  it('plays the intro move, then the replies between the moves of the reader', () => {
    const { machine, pendingTimers, fireNextTimer } = openSession([
      buildTrainingCard('one', {
        board: {
          fen: ROOKS_BEFORE_INTRO,
          orientation: 'white',
          introMoveUci: 'b8a8',
          arePiecesHidden: false,
        },
        steps: [buildMovesStep()],
      }),
    ]);
    expect(machine.getSnapshot()).toMatchObject({ fen: ROOKS_BEFORE_INTRO, isBoardMoving: true });
    machine.showAnswer();
    expect(machine.getSnapshot().phase).toBe('asking');
    expect(pendingTimers.map((timer) => timer.delayMilliseconds)).toEqual([450]);
    fireNextTimer();
    expect(machine.getSnapshot()).toMatchObject({ fen: ROOKS_ASKED, isBoardMoving: false });
    expect(machine.playMove('e2e8')).toBe('accepted');
    expect(machine.getSnapshot()).toMatchObject({ fen: AFTER_FIRST_MOVE, isBoardMoving: true });
    expect(machine.playMove('a8e8')).toBe('refused');
    expect(pendingTimers.map((timer) => timer.delayMilliseconds)).toEqual([450]);
    fireNextTimer();
    expect(machine.getSnapshot()).toMatchObject({ fen: AFTER_REPLY, isBoardMoving: false });
    expect(machine.playMove('e1e8')).toBe('accepted');
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'answered',
      stepOutcome: 'recalled',
      fen: AFTER_MATE,
      answerMoveUci: null,
    });
  });

  it('refuses an illegal move without ending the step', () => {
    const { machine } = openSession([buildTrainingCard('one', { steps: [buildMovesStep()] })]);
    expect(machine.playMove('e2d8')).toBe('refused');
    expect(machine.getSnapshot().phase).toBe('asking');
  });

  it('shows the right move after a wrong one, at each point of the line', () => {
    const { machine, fireNextTimer, pendingTimers } = openSession([
      buildTrainingCard('one', { steps: [buildMovesStep()] }),
      buildTrainingCard('two', { steps: [buildMovesStep()] }),
    ]);
    expect(machine.playMove('g2g3')).toBe('accepted');
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'answered',
      stepOutcome: 'missed',
      answerMoveUci: null,
      wrongMoveUci: 'g2g3',
      isBoardMoving: true,
      fen: AFTER_WRONG_MOVE,
    });
    expect(pendingTimers.map((timer) => timer.delayMilliseconds)).toEqual([700]);
    fireNextTimer();
    expect(machine.getSnapshot()).toMatchObject({
      answerMoveUci: 'e2e8',
      isBoardMoving: false,
      fen: AFTER_FIRST_MOVE,
    });
    machine.advance();
    machine.playMove('e2e8');
    fireNextTimer();
    machine.playMove('g2g3');
    fireNextTimer();
    expect(machine.getSnapshot()).toMatchObject({
      stepOutcome: 'missed',
      answerMoveUci: 'e1e8',
      fen: AFTER_MATE,
    });
  });

  it('leaves the next card alone when the reader does not wait for the right move', () => {
    const { machine, fireNextTimer } = openSession([
      buildTrainingCard('one', { steps: [buildMovesStep()] }),
      buildTrainingCard('two', { steps: [buildMovesStep()] }),
    ]);
    machine.playMove('g2g3');
    machine.advance();
    const nextCard = machine.getSnapshot();
    fireNextTimer();
    expect(machine.getSnapshot()).toBe(nextCard);
  });

  it('refuses a move the position does not allow, and keeps asking', () => {
    const { machine } = openSession([buildTrainingCard('one', { steps: [buildMovesStep()] })]);
    expect(machine.playMove('g2g5')).toBe('refused');
    expect(machine.getSnapshot()).toMatchObject({ phase: 'asking', stepOutcome: null });
  });

  it('shows the move the reader gives up on', () => {
    const { machine } = openSession([buildTrainingCard('one', { steps: [buildMovesStep()] })]);
    machine.showAnswer();
    expect(machine.getSnapshot()).toMatchObject({
      stepOutcome: 'missed',
      wrongMoveUci: null,
      answerMoveUci: 'e2e8',
      fen: AFTER_FIRST_MOVE,
    });
  });

  it('shows no move when the line is empty', () => {
    const { machine } = openSession([queenCard([])]);
    machine.showAnswer();
    expect(machine.getSnapshot()).toMatchObject({ answerMoveUci: null, fen: QUEEN_FEN });
  });

  it('ends as right on another accepted first move, and on any checkmate', () => {
    const accepted = openSession([queenCard(['a1a7', 'h8g8', 'a7g7'], ['a1b1'])]);
    expect(accepted.machine.playMove('a1b1')).toBe('accepted');
    expect(accepted.machine.getSnapshot()).toMatchObject({
      phase: 'answered',
      stepOutcome: 'recalled',
      fen: '7k/8/6K1/8/8/8/8/1Q6 b - - 1 1',
    });
    const checkmate = openSession([queenCard(['a1a7', 'h8g8', 'a7g7'])]);
    expect(checkmate.machine.playMove('a1a8')).toBe('accepted');
    expect(checkmate.machine.getSnapshot().stepOutcome).toBe('recalled');
  });

  it('accepts an alternative on the first move only', () => {
    const { machine, fireNextTimer } = openSession([queenCard(['a1a7', 'h8g8', 'a7g7'], ['g6f6'])]);
    machine.playMove('a1a7');
    fireNextTimer();
    expect(machine.playMove('g6f6')).toBe('accepted');
    expect(machine.getSnapshot().stepOutcome).toBe('missed');
  });

  it('asks each move of a long line in its turn', () => {
    const line = ['a1a7', 'h8g8', 'a7b7', 'g8h8', 'b7b8'];
    const { machine, fireNextTimer } = openSession([queenCard(line)]);
    machine.playMove('a1a7');
    fireNextTimer();
    machine.playMove('a7b7');
    fireNextTimer();
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'asking',
      fen: '7k/1Q6/6K1/8/8/8/8/8 w - - 4 3',
    });
    machine.playMove('b7b8');
    expect(machine.getSnapshot()).toMatchObject({ phase: 'answered', stepOutcome: 'recalled' });
  });

  it('ends on the last move of the reader when the line stops on a reply', () => {
    const { machine } = openSession([queenCard(['a1a7', 'h8g8'])]);
    machine.playMove('a1a7');
    expect(machine.getSnapshot()).toMatchObject({ phase: 'answered', stepOutcome: 'recalled' });
  });

  it('takes neither a choice nor a square', () => {
    const { machine } = openSession([buildTrainingCard('one', { steps: [buildMovesStep()] })]);
    machine.chooseAnswer('attack');
    machine.tapSquare('a3');
    expect(machine.getSnapshot().phase).toBe('asking');
  });
});

function readMoves(machine: TrainingMachine): readonly string[] {
  return machine.getSnapshot().playedMovesUci;
}

describe('the moves played on a card', () => {
  const card = buildTrainingCard('one', { steps: [buildMovesStep()] });

  it('holds his moves and the replies in order, and empties on the next card', () => {
    const { machine, fireNextTimer } = openSession([card, buildTrainingCard('two')]);
    expect(readMoves(machine)).toEqual([]);
    machine.playMove('e2e8');
    fireNextTimer();
    expect(readMoves(machine)).toEqual(['e2e8', 'a8e8']);
    machine.playMove('e1e8');
    expect(readMoves(machine)).toEqual(['e2e8', 'a8e8', 'e1e8']);
    machine.advance();
    expect(readMoves(machine)).toEqual([]);
  });

  it('ends on the wrong move as soon as it is played, and the correction is not one of them', () => {
    const { machine, fireNextTimer } = openSession([card]);
    machine.playMove('e2e8');
    fireNextTimer();
    machine.playMove('g2g3');
    expect(readMoves(machine)).toEqual(['e2e8', 'a8e8', 'g2g3']);
    fireNextTimer();
    expect(readMoves(machine)).toEqual(['e2e8', 'a8e8', 'g2g3']);
  });

  it('leaves out an answer he asked to see', () => {
    const { machine } = openSession([card]);
    machine.showAnswer();
    expect(readMoves(machine)).toEqual([]);
  });

  it('keeps them through a choice, and starts again with a second line of moves', () => {
    const why = buildChoiceStep();
    const { machine } = openSession([
      buildTrainingCard('one', { steps: [buildMovesStep(), why, buildMovesStep()] }),
    ]);
    machine.playMove('g2g3');
    machine.advance();
    expect(readMoves(machine)).toEqual(['g2g3']);
    machine.chooseAnswer('attack');
    machine.advance();
    expect(readMoves(machine)).toEqual([]);
  });
});

describe('a step that asks for squares', () => {
  it('ends when every square is found, and counts a square once', () => {
    const { machine } = openSession([buildTrainingCard('one', { steps: [buildSquaresStep()] })]);
    machine.tapSquare('c3');
    machine.tapSquare('c3');
    expect(machine.getSnapshot()).toMatchObject({ phase: 'asking', foundSquares: ['c3'] });
    machine.tapSquare('a3');
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'answered',
      stepOutcome: 'recalled',
      foundSquares: ['c3', 'a3'],
      wrongSquare: null,
    });
  });

  it('fails on a wrong tap', () => {
    const { machine } = openSession([buildTrainingCard('one', { steps: [buildSquaresStep()] })]);
    machine.tapSquare('b3');
    expect(machine.getSnapshot()).toMatchObject({ stepOutcome: 'missed', wrongSquare: 'b3' });
  });
});

describe('a card with no board', () => {
  it('shows an empty board position', () => {
    const { machine } = openSession([buildTrainingCard('one', { board: null })]);
    expect(machine.getSnapshot()).toMatchObject({
      fen: '8/8/8/8/8/8/8/8 w - - 0 1',
      isBoardMoving: false,
    });
  });
});

describe('a question on moves to imagine', () => {
  const card = buildTrainingCard('one', {
    steps: [buildChoiceStep({ hiddenMoves: buildHiddenMoves() })],
    explanation: say('Because'),
  });

  it.each(['attack', 'trade', 'show'])(
    'keeps the board still, then plays the moves one by one after %s',
    (answer) => {
      const { machine, fireNextTimer, pendingTimers } = openSession([card]);
      expect(pendingTimers).toEqual([]);
      expect(machine.getSnapshot()).toMatchObject({ fen: ROOKS_ASKED, isBoardMoving: false });
      if (answer === 'show') machine.showAnswer();
      else machine.chooseAnswer(answer);
      const steps = [AFTER_FIRST_MOVE, AFTER_REPLY, AFTER_MATE].map((fen) => {
        expect(machine.getSnapshot()).toMatchObject({ phase: 'answered', isBoardMoving: true });
        expect(pendingTimers.map((timer) => timer.delayMilliseconds)).toEqual([700]);
        fireNextTimer();
        return machine.getSnapshot().fen === fen;
      });
      expect(steps).toEqual([true, true, true]);
      expect(machine.getSnapshot()).toMatchObject({ phase: 'answered', isBoardMoving: false });
      expect(pendingTimers).toEqual([]);
    },
  );

  it.each([0, 1, 2])('goes on after %i moves, and plays nothing on the next card', (played) => {
    const { machine, fireNextTimer, pendingTimers } = openSession([card, buildTrainingCard('two')]);
    machine.chooseAnswer('attack');
    for (let move = 0; move < played; move += 1) fireNextTimer();
    machine.advance();
    const nextCard = machine.getSnapshot();
    expect(nextCard).toMatchObject({
      phase: 'asking',
      askNumber: 2,
      fen: ROOKS_ASKED,
      isBoardMoving: false,
    });
    while (pendingTimers.length > 0) fireNextTimer();
    expect(machine.getSnapshot()).toBe(nextCard);
  });

  it('goes straight to the last position when motion is reduced', () => {
    const { machine, motion, pendingTimers } = openSession([card]);
    motion.isReduced = true;
    machine.chooseAnswer('trade');
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'answered',
      fen: AFTER_MATE,
      isBoardMoving: false,
    });
    expect(pendingTimers).toEqual([]);
  });

  it('plays them on a question that asks for squares too', () => {
    const { machine, fireNextTimer } = openSession([
      buildTrainingCard('one', {
        steps: [buildSquaresStep({ hiddenMoves: buildHiddenMoves() })],
      }),
    ]);
    machine.tapSquare('a3');
    expect(machine.getSnapshot()).toMatchObject({ phase: 'asking', fen: ROOKS_ASKED });
    machine.tapSquare('c3');
    fireNextTimer();
    expect(machine.getSnapshot().fen).toBe(AFTER_FIRST_MOVE);
  });
});

describe('a move played before the opponent answered', () => {
  const KNIGHT_MATES_FEN = '8/8/8/8/8/8/5p2/k1K3R1 b - - 0 1';

  function openPromotion(solutionUci: string[], acceptedFirstMovesUci: string[] = []) {
    return openSession([
      buildTrainingCard('promotion', {
        board: {
          fen: KNIGHT_MATES_FEN,
          orientation: 'black',
          introMoveUci: null,
          arePiecesHidden: false,
        },
        steps: [buildMovesStep({ solutionUci, acceptedFirstMovesUci })],
      }),
    ]);
  }

  it('is asked again, and stores nothing, when only the piece it took is wrong', () => {
    const { machine, storedEvents } = openPromotion(['f2g1n']);
    expect(machine.playQueuedMove('f2g1q')).toBe('refused');
    expect(machine.getSnapshot()).toMatchObject({ phase: 'asking', fen: KNIGHT_MATES_FEN });
    expect(storedEvents).toEqual([]);
    machine.playMove('f2g1n');
    expect(storedEvents.map(({ outcome }) => outcome)).toEqual(['recalled']);
  });

  it('plays like any other when it is right or on other squares', () => {
    const right = openPromotion(['f2g1n'], ['f2g1q']);
    expect(right.machine.playQueuedMove('f2g1q')).toBe('accepted');
    expect(right.machine.getSnapshot().stepOutcome).toBe('recalled');
    const wrong = openPromotion(['f2g1n']);
    expect(wrong.machine.playQueuedMove('f2f1q')).toBe('accepted');
    expect(wrong.machine.getSnapshot().stepOutcome).toBe('missed');
  });

  it('is a miss once the reader chose the wrong piece', () => {
    const { machine } = openPromotion(['f2g1n']);
    expect(machine.playMove('f2g1q')).toBe('accepted');
    expect(machine.getSnapshot().stepOutcome).toBe('missed');
  });
});
