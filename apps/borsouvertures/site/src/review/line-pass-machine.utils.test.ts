import { describe, expect, it, vi } from 'vitest';
import { buildExampleDeck } from '@/decks/deck.test-utils';
import { STARTING_FEN } from '@/decks/line-stepper.utils';
import { MAIN_LINE_READER_MOVES, prepareExampleLine, startLinePass } from './line-pass.test-utils';
import { createLinePassMachine } from './line-pass-machine.utils';
import { buildReviewDriver } from './review-machine.test-utils';
import { buildEventId, PHONE } from './review.test-utils';

const AFTER_D4 = 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1';
const AFTER_D4_D5 = 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2';
const MAIN_LINE_END = 'r1bqkbnr/ppp2ppp/2n5/4P3/2Pp4/5N2/PP2PPPP/RNBQKB1R w KQkq - 2 5';
const PROMOTION_FEN = '4k3/8/8/8/8/8/4Kp2/6N1 b - - 0 7';

type StartedPass = ReturnType<typeof startLinePass>;

function playMoves({ machine, playUntilAsked }: StartedPass, moves: readonly string[]): void {
  for (const uci of moves) {
    playUntilAsked();
    expect(machine.playMove(uci)).toBe('played');
  }
}

function listOutcomes({ driver }: StartedPass): string[] {
  return driver.storedEvents.map((event) => event.outcome);
}

function buildPromotionLine(isLearned: boolean) {
  const prepared = prepareExampleLine('Main line', { isLearned });
  const [, firstReaderMove] = prepared.moves;
  if (firstReaderMove === undefined) throw new Error('the example line has a reader move');
  const promotion = { ...firstReaderMove, plyIndex: 0, uci: 'f2g1n', fenBefore: PROMOTION_FEN };
  return { ...prepared, moves: [promotion] };
}

// @FollowsBlueprint test-machine-transition
describe('the guided pass', () => {
  it('starts a line not learned, with the opponent alone on his first move', () => {
    const { driver, machine } = startLinePass([
      prepareExampleLine('Main line', { isLearned: false }),
    ]);
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'opponent-moving',
      asked: null,
      fen: STARTING_FEN,
      current: { pass: { mode: 'guided', ply: 0, missedPlies: [], returningPlies: [] } },
      isLastLine: true,
    });
    expect(driver.pendingTimers.map((timer) => timer.delayMilliseconds)).toEqual([450]);
    driver.fireNextTimer();
    expect(machine.getSnapshot()).toMatchObject({
      phase: 'asking',
      fen: AFTER_D4,
      asked: { move: { uci: 'd7d5' } },
    });
  });

  it('goes on with the opponent as soon as he plays the move shown', () => {
    const pass = startLinePass([prepareExampleLine('Main line', { isLearned: false })]);
    playMoves(pass, ['d7d5']);
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'opponent-moving',
      asked: null,
      fen: AFTER_D4_D5,
    });
  });

  it('refuses another move, keeps the question and stores nothing', () => {
    const { driver, machine, playUntilAsked } = startLinePass([
      prepareExampleLine('Main line', { isLearned: false }),
    ]);
    playUntilAsked();
    const asking = machine.getSnapshot();
    expect(machine.playMove('g8f6')).toBe('refused');
    machine.showMove();
    machine.advance();
    expect(machine.getSnapshot()).toBe(asking);
    expect(driver.storedEvents).toEqual([]);
    expect(driver.productEvents).toEqual([]);
  });

  it('leads by itself to the pass from memory, at the starting position', () => {
    const pass = startLinePass([prepareExampleLine('Main line', { isLearned: false })]);
    playMoves(pass, MAIN_LINE_READER_MOVES);
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'pausing',
      asked: null,
      fen: MAIN_LINE_END,
    });
    expect(pass.driver.pendingTimers.map((timer) => timer.delayMilliseconds)).toEqual([900]);
    pass.driver.fireNextTimer();
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'opponent-moving',
      fen: STARTING_FEN,
      current: { pass: { mode: 'memory', ply: 0 } },
    });
    expect(pass.driver.storedEvents).toEqual([]);
  });
});

describe('the pass from memory', () => {
  it('starts a learned line at once, and stores one answer per move', () => {
    const line = prepareExampleLine('Main line');
    const pass = startLinePass([line]);
    expect(pass.machine.getSnapshot().current?.pass.mode).toBe('memory');
    playMoves(pass, MAIN_LINE_READER_MOVES);
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'line-ended',
      asked: null,
      fen: MAIN_LINE_END,
      current: { pass: { ply: 8, missedPlies: [] } },
      answeredCount: 4,
      recalledCount: 4,
    });
    expect(listOutcomes(pass)).toEqual(['recalled', 'recalled', 'recalled', 'recalled']);
    expect(pass.driver.storedEvents[0]).toEqual({
      id: buildEventId(1),
      cardId: line.moves[1]?.cardId,
      outcome: 'recalled',
      reviewedAt: '2026-01-10T22:30:00.000Z',
      calendarDay: '2026-01-10',
      deviceId: PHONE,
      receivedAt: null,
    });
    expect(pass.driver.productEvents).toEqual(
      MAIN_LINE_READER_MOVES.map(() => ({
        name: 'card_reviewed',
        cardKind: 'move',
        outcome: 'recalled',
      })),
    );
  });

  it('stamps the calendar day of the device', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    pass.driver.clock.utcOffsetMinutes = 120;
    playMoves(pass, ['d7d5']);
    expect(pass.driver.storedEvents[0]?.calendarDay).toBe('2026-01-11');
  });

  it('shows a wrong move for one second, then the book move, which he plays to go on', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    playMoves(pass, ['g8f6']);
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'wrong-shown',
      asked: null,
      shownWrongMoveUci: 'g8f6',
      fen: 'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 1 2',
    });
    expect(pass.driver.pendingTimers.map((timer) => timer.delayMilliseconds)).toEqual([1000]);
    pass.driver.fireNextTimer();
    const correcting = pass.machine.getSnapshot();
    expect(correcting).toMatchObject({
      phase: 'correcting',
      asked: { move: { uci: 'd7d5' } },
      shownWrongMoveUci: null,
      fen: AFTER_D4,
    });
    expect(pass.machine.playMove('g8f6')).toBe('refused');
    pass.machine.showMove();
    expect(pass.machine.getSnapshot()).toBe(correcting);
    expect(pass.machine.playMove('d7d5')).toBe('played');
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'opponent-moving',
      fen: AFTER_D4_D5,
    });
    expect(listOutcomes(pass)).toEqual(['missed']);
  });

  it('misses a move on Show, and shows it at once', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    pass.machine.showMove();
    expect(pass.machine.getSnapshot().phase).toBe('opponent-moving');
    pass.playUntilAsked();
    pass.machine.showMove();
    expect(pass.machine.getSnapshot()).toMatchObject({ phase: 'correcting', fen: AFTER_D4 });
    expect(listOutcomes(pass)).toEqual(['missed']);
  });

  it('asks a missed move again at the end, from the move before it, and stores no second answer', () => {
    const line = prepareExampleLine('Main line');
    const pass = startLinePass([line]);
    playMoves(pass, ['d7d5', 'g8f6', 'e7e5', 'd5d4', 'b8c6']);
    expect(pass.machine.getSnapshot()).toMatchObject({ phase: 'pausing', fen: MAIN_LINE_END });
    pass.driver.fireNextTimer();
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'opponent-moving',
      fen: AFTER_D4_D5,
      current: { pass: { isReturning: true, ply: 2, returningPlies: [] } },
    });
    playMoves(pass, ['e7e5']);
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'line-ended',
      fen: MAIN_LINE_END,
      current: { pass: { ply: 8, missedPlies: [3] } },
      answeredCount: 4,
      recalledCount: 3,
    });
    expect(listOutcomes(pass)).toEqual(['recalled', 'missed', 'recalled', 'recalled']);
    expect(pass.driver.returnFinds).toEqual([line.moves[3]?.cardId]);
  });

  it('keeps asking a move missed on its return, after the other ones, and stores each miss', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    playMoves(pass, ['g8f6', 'd7d5', 'g8f6', 'e7e5', 'd5d4', 'b8c6']);
    playMoves(pass, ['g8f6', 'd7d5']);
    expect(pass.machine.getSnapshot()).toMatchObject({ phase: 'pausing', fen: AFTER_D4_D5 });
    playMoves(pass, ['e7e5', 'd7d5']);
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'line-ended',
      current: { pass: { missedPlies: [1, 3] } },
      recalledCount: 2,
    });
    expect(listOutcomes(pass)).toEqual(['missed', 'missed', 'recalled', 'recalled', 'missed']);
    expect(pass.driver.returnFinds).toHaveLength(2);
  });

  it('asks a missed first move of a white line from the starting position', () => {
    const deck = { ...buildExampleDeck(), side: 'white' as const };
    const pass = startLinePass([prepareExampleLine('Main line', { deck })]);
    playMoves(pass, ['e2e4', 'd2d4', 'c2c4', 'd4e5', 'g1f3']);
    pass.playUntilAsked();
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'asking',
      fen: STARTING_FEN,
      asked: { move: { uci: 'd2d4' } },
      current: { pass: { isReturning: true } },
    });
  });

  it('ends a line whose last move is the opponent on the position after it', () => {
    const deck = { ...buildExampleDeck(), side: 'white' as const };
    const pass = startLinePass([prepareExampleLine('Main line', { deck })]);
    playMoves(pass, ['d2d4', 'c2c4', 'd4e5', 'g1f3']);
    expect(pass.machine.getSnapshot().phase).toBe('opponent-moving');
    pass.playUntilAsked();
    expect(pass.machine.getSnapshot()).toMatchObject({ phase: 'line-ended', fen: MAIN_LINE_END });
  });

  it('ignores a move played while the opponent moves', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    const waiting = pass.machine.getSnapshot();
    expect(pass.machine.playMove('d7d5')).toBe('refused');
    expect(pass.machine.getSnapshot()).toBe(waiting);
  });

  it('misses a promotion to the wrong piece, shows it, then gives the right one', () => {
    const pass = startLinePass([buildPromotionLine(true)]);
    expect(pass.machine.playMove('f2g1q')).toBe('played');
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'wrong-shown',
      shownWrongMoveUci: 'f2g1q',
      fen: '4k3/8/8/8/8/8/4K3/6q1 w - - 0 8',
    });
    expect(listOutcomes(pass)).toEqual(['missed']);
    pass.driver.fireNextTimer();
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'correcting',
      asked: { move: { uci: 'f2g1n' } },
    });
  });

  it('asks a queued promotion again when only the piece is wrong, since he chose none', () => {
    const pass = startLinePass([buildPromotionLine(true)]);
    const asking = pass.machine.getSnapshot();
    expect(pass.machine.playQueuedMove('f2g1q')).toBe('refused');
    expect(pass.machine.getSnapshot()).toBe(asking);
    expect(pass.driver.storedEvents).toEqual([]);
    expect(pass.machine.playQueuedMove('f2f1q')).toBe('played');
    expect(listOutcomes(pass)).toEqual(['missed']);
  });

  it('plays a queued move that is the right one, and none while nothing is asked', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    expect(pass.machine.playQueuedMove('d7d5')).toBe('refused');
    pass.playUntilAsked();
    expect(pass.machine.playQueuedMove('d7d5')).toBe('played');
    expect(listOutcomes(pass)).toEqual(['recalled']);
  });

  it('refuses a promotion to the wrong piece in the guided pass, and stores nothing', () => {
    const pass = startLinePass([buildPromotionLine(false)]);
    const asking = pass.machine.getSnapshot();
    expect(pass.machine.playMove('f2g1q')).toBe('refused');
    expect(pass.machine.getSnapshot()).toBe(asking);
    expect(pass.driver.storedEvents).toEqual([]);
  });

  it('counts a move that shares only its arrival square as wrong', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    playMoves(pass, ['d7d5', 'e7e5']);
    pass.playUntilAsked();
    expect(pass.machine.playMove('d8d4')).toBe('played');
    expect(pass.machine.getSnapshot().phase).toBe('wrong-shown');
  });
});

describe('what the day already holds', () => {
  it('stores no second right answer for a move answered today, but every miss', () => {
    const line = prepareExampleLine('Main line');
    const lastButOne = line.moves[5]?.cardId;
    const last = line.moves[7]?.cardId;
    const pass = startLinePass([line], new Set([lastButOne ?? '', last ?? '']));
    playMoves(pass, ['d7d5', 'g8f6', 'e7e5', 'd5d4', 'b8c6']);
    expect(pass.driver.storedEvents.map((event) => [event.cardId, event.outcome])).toEqual([
      [line.moves[3]?.cardId, 'missed'],
      [lastButOne, 'recalled'],
      [last, 'recalled'],
    ]);
  });

  it('stores a move shared by two lines once', () => {
    const pass = startLinePass([
      prepareExampleLine('Main line'),
      prepareExampleLine('Lasker Trap'),
    ]);
    playMoves(pass, MAIN_LINE_READER_MOVES);
    pass.machine.advance();
    playMoves(pass, ['d7d5', 'e7e5', 'd5d4', 'f8b4', 'd4e3']);
    expect(pass.driver.storedEvents).toHaveLength(6);
    expect(pass.machine.getSnapshot()).toMatchObject({ answeredCount: 9, recalledCount: 9 });
  });

  it('stores nothing for a move no card holds, right or missed', () => {
    const deck = { ...buildExampleDeck(), cards: [] };
    const pass = startLinePass([prepareExampleLine('Main line', { deck })]);
    playMoves(pass, ['g8f6', 'd7d5', 'e7e5', 'd5d4', 'b8c6', 'd7d5']);
    expect(pass.machine.getSnapshot().phase).toBe('line-ended');
    expect(pass.driver.storedEvents).toEqual([]);
    expect(pass.driver.returnFinds).toEqual([]);
  });
});

describe('learning a line', () => {
  it('records the line once its pass from memory ends, before its missed moves return', () => {
    const pass = startLinePass([prepareExampleLine('Main line', { isLearned: false })]);
    playMoves(pass, MAIN_LINE_READER_MOVES);
    playMoves(pass, ['g8f6', 'd7d5', 'e7e5', 'd5d4']);
    const learned = { name: 'line_learned', deckId: 'albin-countergambit' };
    expect(pass.driver.productEvents).not.toContainEqual(learned);
    playMoves(pass, ['b8c6']);
    expect(pass.driver.productEvents.at(-1)).toEqual(learned);
    playMoves(pass, ['d7d5']);
    expect(pass.driver.productEvents.filter((event) => event.name === 'line_learned')).toHaveLength(
      1,
    );
  });

  it('records nothing for a line learned before', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    playMoves(pass, MAIN_LINE_READER_MOVES);
    expect(pass.driver.productEvents.map((event) => event.name)).not.toContain('line_learned');
  });
});

describe('moving through the lines', () => {
  it('waits for him between two lines, then completes once', () => {
    const pass = startLinePass([
      prepareExampleLine('Main line'),
      prepareExampleLine('Lasker Trap', { isLearned: false }),
    ]);
    expect(pass.machine.getSnapshot().isLastLine).toBe(false);
    pass.machine.advance();
    expect(pass.machine.getSnapshot().current?.prepared.line.name).toBe('Main line');
    playMoves(pass, MAIN_LINE_READER_MOVES);
    expect(pass.countCompletions()).toBe(0);
    pass.machine.advance();
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'opponent-moving',
      isLastLine: true,
      fen: STARTING_FEN,
      current: { prepared: { line: { name: 'Lasker Trap' } }, pass: { mode: 'guided' } },
    });
    const laskerMoves = ['d7d5', 'e7e5', 'd5d4', 'f8b4', 'd4e3'];
    playMoves(pass, [...laskerMoves, ...laskerMoves]);
    pass.machine.advance();
    expect(pass.machine.getSnapshot()).toMatchObject({ phase: 'completed', current: null });
    expect(pass.countCompletions()).toBe(1);
    pass.machine.advance();
    expect(pass.countCompletions()).toBe(1);
  });

  it('completes at once with no line, and ignores every command', () => {
    const pass = startLinePass([]);
    expect(pass.machine.getSnapshot()).toMatchObject({ phase: 'completed', current: null });
    expect(pass.countCompletions()).toBe(1);
    expect(pass.machine.playMove('d7d5')).toBe('refused');
    pass.machine.showMove();
    expect(pass.driver.storedEvents).toEqual([]);
  });

  it('goes through a line with no move without failing', () => {
    const pass = startLinePass([
      { ...prepareExampleLine('Main line', { isLearned: false }), moves: [] },
    ]);
    expect(pass.machine.getSnapshot()).toMatchObject({ phase: 'pausing', fen: STARTING_FEN });
    pass.driver.fireNextTimer();
    expect(pass.machine.getSnapshot()).toMatchObject({
      phase: 'line-ended',
      fen: STARTING_FEN,
      answeredCount: 0,
    });
  });

  it('starts each session from zero', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    playMoves(pass, MAIN_LINE_READER_MOVES);
    pass.machine.start({
      lines: [prepareExampleLine('Main line')],
      cardIdsToStore: new Set(),
      onCompleted: vi.fn(),
    });
    expect(pass.machine.getSnapshot()).toMatchObject({ answeredCount: 0, recalledCount: 0 });
  });

  it('remembers the finished lines after he leaves or starts again, stored or not', () => {
    const mainLine = prepareExampleLine('Main line');
    const pass = startLinePass([mainLine], new Set());
    expect(pass.machine.getSnapshot().finishedLines).toEqual([]);
    playMoves(pass, MAIN_LINE_READER_MOVES);
    const finishedLines = [{ deckId: mainLine.deck.id, lineName: 'Main line' }];
    expect(pass.driver.storedEvents).toEqual([]);
    expect(pass.machine.getSnapshot().finishedLines).toEqual(finishedLines);
    pass.machine.leave();
    expect(pass.machine.getSnapshot().finishedLines).toEqual(finishedLines);
    pass.machine.start({ lines: [mainLine], cardIdsToStore: new Set(), onCompleted: vi.fn() });
    expect(pass.machine.getSnapshot().finishedLines).toEqual(finishedLines);
  });

  it('leaves a line during the opponent move, and plays nothing after', () => {
    const pass = startLinePass([prepareExampleLine('Main line')]);
    playMoves(pass, ['d7d5']);
    pass.machine.leave();
    const left = pass.machine.getSnapshot();
    expect(left).toMatchObject({ phase: 'idle', current: null, asked: null });
    pass.driver.fireNextTimer();
    expect(pass.machine.getSnapshot()).toBe(left);
    expect(pass.driver.storedEvents).toHaveLength(1);
  });

  it('notifies a subscriber on each change and stops after it unsubscribes', () => {
    const machine = createLinePassMachine(buildReviewDriver().options);
    expect(machine.getSnapshot()).toEqual({
      phase: 'idle',
      current: null,
      asked: null,
      fen: STARTING_FEN,
      shownWrongMoveUci: null,
      isLastLine: true,
      answeredCount: 0,
      recalledCount: 0,
      finishedLines: [],
    });
    const listener = vi.fn();
    const unsubscribe = machine.subscribe(listener);
    machine.start({
      lines: [prepareExampleLine('Main line')],
      cardIdsToStore: new Set(),
      onCompleted: vi.fn(),
    });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    machine.leave();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
