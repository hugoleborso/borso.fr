import { describe, expect, it } from 'vitest';
import { MAIN_LINE_READER_MOVES, prepareExampleLine, startLinePass } from './line-pass.test-utils';
import type { CurrentLine, LinePassSnapshot } from './line-pass-machine.utils';
import {
  countKnownMoves,
  isLineEnded,
  isLineMoveKept,
  listPassArrows,
  selectOpponentMove,
  selectPassMark,
  selectPassMover,
  selectPassPosition,
  selectShownMove,
  selectTurnPrompt,
} from './line-pass-view.core';

type StartedPass = ReturnType<typeof startLinePass>;

function startGuided(): StartedPass {
  return startLinePass([prepareExampleLine('Main line', { isLearned: false })]);
}

function startFromMemory(): StartedPass {
  return startLinePass([prepareExampleLine('Main line')]);
}

function playMoves({ machine, playUntilAsked }: StartedPass, moves: readonly string[]): void {
  for (const uci of moves) {
    playUntilAsked();
    machine.playMove(uci);
  }
}

function readCurrent({ machine }: StartedPass): CurrentLine {
  const { current } = machine.getSnapshot();
  if (current === null) throw new Error('a line is being played');
  return current;
}

function readTurn({ machine }: StartedPass): string[] {
  const { phase } = machine.getSnapshot();
  return [phase, selectTurnPrompt(machine.getSnapshot())];
}

function readPosition(pass: StartedPass): number {
  return selectPassPosition(readCurrent(pass), pass.machine.getSnapshot());
}

function readShown(snapshot: LinePassSnapshot): (string | null)[] {
  return [selectShownMove(snapshot)?.notation ?? null, ...listPassArrows(snapshot)];
}

// @FollowsBlueprint test-pure-unit
describe('what the guided pass shows', () => {
  it('shows the move to play with its arrow, then leaves it named while the opponent moves', () => {
    const pass = startGuided();
    expect(readShown(pass.machine.getSnapshot())).toEqual([null]);
    pass.playUntilAsked();
    expect(readShown(pass.machine.getSnapshot())).toEqual(['1...\u00a0d5', 'd7d5']);
    pass.machine.playMove('d7d5');
    expect(readShown(pass.machine.getSnapshot())).toEqual(['1...\u00a0d5']);
    pass.playUntilAsked();
    expect(readShown(pass.machine.getSnapshot())).toEqual(['2...\u00a0e5', 'e7e5']);
  });

  it('names the last move until the pass from memory starts', () => {
    const pass = startGuided();
    playMoves(pass, MAIN_LINE_READER_MOVES);
    expect(readShown(pass.machine.getSnapshot())).toEqual(['4...\u00a0Nc6']);
    pass.driver.fireNextTimer();
    expect(readShown(pass.machine.getSnapshot())).toEqual([null]);
  });
});

it('names his own last move when the guided line ends on a move of the opponent', () => {
  const prepared = prepareExampleLine('Main line', { isLearned: false });
  const pass = startLinePass([{ ...prepared, deck: { ...prepared.deck, side: 'white' } }]);
  playMoves(pass, ['d2d4', 'c2c4', 'd4e5', 'g1f3']);
  pass.driver.fireNextTimer();
  expect(pass.machine.getSnapshot().phase).toBe('pausing');
  expect(readShown(pass.machine.getSnapshot())).toEqual(['4.\u00a0Nf3']);
});

describe('what the pass from memory shows', () => {
  it('gives no move and no arrow before an answer', () => {
    const pass = startFromMemory();
    pass.playUntilAsked();
    expect(readShown(pass.machine.getSnapshot())).toEqual([null]);
    expect(selectPassMark(pass.machine.getSnapshot())).toBeNull();
    playMoves(pass, ['d7d5']);
    expect(readShown(pass.machine.getSnapshot())).toEqual([null]);
    pass.machine.leave();
    expect(readShown(pass.machine.getSnapshot())).toEqual([null]);
  });

  it('marks a wrong move alone, then gives the book move and its arrow', () => {
    const pass = startFromMemory();
    playMoves(pass, ['g8f6']);
    expect(readShown(pass.machine.getSnapshot())).toEqual([null]);
    expect(selectPassMark(pass.machine.getSnapshot())).toEqual({ tone: 'missed', square: 'f6' });
    pass.driver.fireNextTimer();
    expect(readShown(pass.machine.getSnapshot())).toEqual(['1...\u00a0d5', 'd7d5']);
    expect(selectPassMark(pass.machine.getSnapshot())).toBeNull();
  });
});

describe('whose turn the panel says it is', () => {
  it('says it is his only while a move is asked, and nothing under a wrong mark or a correction', () => {
    const pass = startFromMemory();
    expect(readTurn(pass)).toEqual(['opponent-moving', 'opponent-moving']);
    pass.playUntilAsked();
    expect(readTurn(pass)).toEqual(['asking', 'your-move']);
    pass.machine.playMove('g8f6');
    expect(readTurn(pass)).toEqual(['wrong-shown', 'none']);
    pass.driver.fireNextTimer();
    expect(readTurn(pass)).toEqual(['correcting', 'none']);
    pass.machine.playMove('d7d5');
    expect(readTurn(pass)).toEqual(['opponent-moving', 'opponent-moving']);
  });

  it('says nothing after the last move, nor after a move asked again', () => {
    const pass = startFromMemory();
    playMoves(pass, ['g8f6', 'd7d5', 'e7e5', 'd5d4', 'b8c6']);
    expect(readTurn(pass)).toEqual(['pausing', 'none']);
    pass.playUntilAsked();
    expect(readTurn(pass)).toEqual(['asking', 'your-move']);
    pass.machine.playMove('d7d5');
    expect(readTurn(pass)).toEqual(['line-ended', 'none']);
    pass.machine.advance();
    expect(readTurn(pass)).toEqual(['completed', 'none']);
    pass.machine.leave();
    expect(readTurn(pass)).toEqual(['idle', 'none']);
  });
});

describe('who holds the pieces', () => {
  it('gives him his pieces while a move is asked, and while the opponent moves', () => {
    const pass = startFromMemory();
    expect(selectPassMover(pass.machine.getSnapshot())).toBe('black');
    playMoves(pass, ['g8f6']);
    expect(selectPassMover(pass.machine.getSnapshot())).toBe('none');
    pass.driver.fireNextTimer();
    expect(selectPassMover(pass.machine.getSnapshot())).toBe('black');
    playMoves(pass, ['d7d5', 'e7e5', 'd5d4', 'b8c6']);
    expect(selectPassMover(pass.machine.getSnapshot())).toBe('none');
    pass.machine.leave();
    expect(selectPassMover(pass.machine.getSnapshot())).toBe('none');
  });
});

it('keeps on the board a move the pass took, and sends any other back', () => {
  expect(isLineMoveKept('played')).toBe(true);
  expect(isLineMoveKept('refused')).toBe(false);
});

describe('where he is in the line', () => {
  it('counts his own moves from one to the last', () => {
    const pass = startFromMemory();
    expect(readPosition(pass)).toBe(1);
    pass.playUntilAsked();
    expect(readPosition(pass)).toBe(1);
    playMoves(pass, ['d7d5', 'e7e5']);
    expect(readPosition(pass)).toBe(3);
    playMoves(pass, ['d5d4', 'b8c6']);
    expect(readPosition(pass)).toBe(4);
  });

  it('stays on the move asked again until the next one comes', () => {
    const pass = startFromMemory();
    for (const missedUci of ['d7d5', 'e7e5']) {
      pass.playUntilAsked();
      pass.machine.showMove();
      pass.machine.playMove(missedUci);
    }
    playMoves(pass, ['d5d4', 'b8c6']);
    expect(readPosition(pass)).toBe(4);
    playMoves(pass, ['d7d5']);
    expect([pass.machine.getSnapshot().phase, readPosition(pass)]).toEqual(['pausing', 1]);
  });

  it('counts the moves he knew at the end', () => {
    const pass = startFromMemory();
    expect(isLineEnded(pass.machine.getSnapshot())).toBe(false);
    playMoves(pass, ['d7d5', 'g8f6', 'e7e5', 'd5d4', 'b8c6', 'e7e5']);
    expect(isLineEnded(pass.machine.getSnapshot())).toBe(true);
    expect(countKnownMoves(readCurrent(pass))).toBe(3);
  });

  it('names the last move of the opponent, the one being played included', () => {
    const pass = startFromMemory();
    expect(selectOpponentMove(readCurrent(pass))?.notation).toBe('1.\u00a0d4');
    playMoves(pass, ['d7d5']);
    expect(selectOpponentMove(readCurrent(pass))?.notation).toBe('2.\u00a0c4');
    pass.playUntilAsked();
    expect(selectOpponentMove(readCurrent(pass))?.notation).toBe('2.\u00a0c4');
  });

  it('names no opponent move before the first move of a white line', () => {
    const { deck, ...line } = prepareExampleLine('Main line');
    const pass = startLinePass([{ ...line, deck: { ...deck, side: 'white' } }]);
    expect(pass.machine.getSnapshot().phase).toBe('asking');
    expect(selectOpponentMove(readCurrent(pass))).toBeNull();
  });
});
