import { describe, expect, it } from 'vitest';
import { buildLine } from '@/openings-lookup/openings.test-utils';
import { type HiddenMoves, type PlayedLine, playHiddenMoves } from './blindfold-lines.core';
import {
  askCaptures,
  askCheck,
  askCheckingMove,
  askQueenSquare,
  type BlindfoldQuestion,
} from './blindfold-questions.core';
import { YES_NO_CHOICES } from './square-cards.core';

const IDENTITY_BY_HIDDEN_MOVES = { 1: 0, 2: 1, 3: 2 } as const;

function buildPlayedLine(moves: string, hiddenMoveCount: 1 | 2 | 3): PlayedLine {
  return { ...buildLine(['Alpha', moves]), identity: IDENTITY_BY_HIDDEN_MOVES[hiddenMoveCount] };
}

function hide(moves: string, hiddenMoveCount: 1 | 2 | 3): HiddenMoves {
  const line = buildPlayedLine(moves, hiddenMoveCount);
  return playHiddenMoves(line, line.movesUci.length);
}

function askLast(moves: string): BlindfoldQuestion | null {
  const line = buildPlayedLine(moves, 2);
  return askCheckingMove(playHiddenMoves(line, line.movesUci.length - 1), line);
}

function listChoiceIds(question: BlindfoldQuestion | null): string[] {
  if (question?.step.kind !== 'choice') throw new Error('the question asks no choice');
  return question.step.choices.map(({ id }) => id);
}

describe('askQueenSquare', () => {
  it('asks where the white queen went, against the square she left and the ones around her', () => {
    const question = askQueenSquare(hide('e4 e5 Qh5 Nc6', 2));
    expect(question).toMatchObject({
      step: {
        kind: 'choice',
        prompt: {
          kind: 'key',
          key: 'drills.vision.blindfold.queen.prompt-white',
          values: { movesEnglish: '2. Qh5 Nc6', movesFrench: '2. Dh5 Cc6' },
        },
        answerId: 'h5',
        feedback: null,
      },
      explanation: {
        kind: 'key',
        key: 'drills.vision.blindfold.queen.explanation',
        values: { square: 'h5' },
      },
    });
    const ids = listChoiceIds(question);
    expect(new Set(ids).size).toBe(4);
    expect(ids).toContain('h5');
    expect(ids).toContain('d1');
    const around = ids.filter((square) => square !== 'h5' && square !== 'd1');
    expect(around.filter((square) => !['g4', 'g5', 'g6', 'h4', 'h6'].includes(square))).toEqual([]);
  });

  it('follows the last queen that moved', () => {
    const question = askQueenSquare(hide('e4 e5 Qh5 Qe7', 2));
    expect(question).toMatchObject({
      step: { prompt: { key: 'drills.vision.blindfold.queen.prompt-black' }, answerId: 'e7' },
    });
    const ids = listChoiceIds(question);
    expect(ids.filter((square) => square === 'd8')).toHaveLength(1);
    const around = ids.filter((square) => square !== 'e7' && square !== 'd8');
    expect(
      around.filter((square) => !['d6', 'd7', 'e6', 'e8', 'f6', 'f7', 'f8'].includes(square)),
    ).toEqual([]);
  });

  it('offers the square she left once when it touches the one she reached', () => {
    const line = buildLine(['Alpha', 'e4 e5 Qe2 Nc6']);
    const choices = [1, 4, 7, 10, 13, 16, 19, 22].map((identity) =>
      listChoiceIds(askQueenSquare(playHiddenMoves({ ...line, identity }, 4))),
    );
    expect(choices.map((ids) => new Set(ids).size)).toEqual(choices.map(() => 4));
    expect(choices.every((ids) => ids.includes('d1'))).toBe(true);
  });

  it('asks nothing when no queen moved', () => {
    expect(askQueenSquare(hide('e4 e5 Nf3 Nc6', 2))).toBeNull();
  });

  it('asks nothing when that queen was taken, or when there are two of them', () => {
    expect(askQueenSquare(hide('e4 d5 exd5 Qxd5 Nc3 e5 Qg4 Bxg4', 2))).toBeNull();
    expect(askQueenSquare(hide('a4 b5 axb5 a6 bxa6 Bb7 axb7 h6 bxa8=Q h5 Qa5', 1))).toBeNull();
  });
});

describe('askCheck', () => {
  it('answers yes and names the attacker', () => {
    expect(askCheck(hide('e4 e5 Qh5 g6 Qxe5+', 1))).toEqual({
      step: {
        kind: 'choice',
        prompt: {
          kind: 'key',
          key: 'drills.vision.blindfold.check.prompt-black',
          values: { movesEnglish: '3. Qxe5', movesFrench: '3. Dxe5' },
        },
        choices: YES_NO_CHOICES,
        answerId: 'yes',
        feedback: null,
      },
      explanation: {
        kind: 'key',
        key: 'drills.vision.blindfold.check.explanation-yes',
        values: { attackers: 'e5' },
      },
    });
  });

  it('names both attackers of a double check', () => {
    expect(
      askCheck(hide('e4 d5 exd5 e6 dxe6 Bxe6 Nc3 h6 Ne4 Bf5 Qe2 h5 Nd6+', 1)).explanation,
    ).toMatchObject({ values: { attackers: 'd6, e2' } });
  });

  it('answers no for a white king nobody attacks', () => {
    expect(askCheck(hide('e4 e5 Nf3 Nc6', 1))).toMatchObject({
      step: { prompt: { key: 'drills.vision.blindfold.check.prompt-white' }, answerId: 'no' },
      explanation: {
        key: 'drills.vision.blindfold.check.explanation-no',
        values: { attackers: '' },
      },
    });
  });
});

describe('askCaptures', () => {
  it('asks each square once, however many pieces can take there', () => {
    expect(askCaptures(hide('e4 d5 Nc3 Nf6', 3))).toEqual({
      step: {
        kind: 'squares',
        prompt: {
          kind: 'key',
          key: 'drills.vision.blindfold.capture.prompt-white',
          values: {
            movesEnglish: '1... d5 2. Nc3 Nf6',
            movesFrench: '1... d5 2. Cc3 Cf6',
            squareCount: 1,
          },
        },
        answerSquares: ['d5'],
        feedback: null,
      },
      explanation: {
        kind: 'key',
        key: 'drills.vision.blindfold.capture.explanation',
        values: { squares: 'd5' },
      },
    });
  });

  it('lists up to three squares in order', () => {
    expect(askCaptures(hide('e4 e5 Nf3 d5 d4', 1))).toMatchObject({
      step: {
        prompt: { key: 'drills.vision.blindfold.capture.prompt-black' },
        answerSquares: ['d4', 'e4'],
      },
      explanation: { values: { squares: 'd4, e4' } },
    });
    expect(askCaptures(hide('e4 e5 Nf3 d5 d4 Bg4', 1))).toMatchObject({
      step: { answerSquares: ['d5', 'e5'] },
    });
    expect(askCaptures(hide('e4 e5 Nf3 d5 d4 Bg4 Bb5+ c6', 1))).toMatchObject({
      step: { answerSquares: ['c6', 'd5', 'e5'] },
    });
  });

  it('asks nothing when there is no capture, more than three, or one en passant', () => {
    expect(askCaptures(hide('e4 e5', 1))).toBeNull();
    expect(askCaptures(hide('e4 e5 Bc4 Nc6 Qh5 g6', 1))).toBeNull();
    expect(askCaptures(hide('e4 a6 e5 d5', 1))).toBeNull();
  });
});

describe('askCheckingMove', () => {
  it('asks the move that gives check among other moves of the same piece', () => {
    const question = askLast('d4 Nf6 c4 e6 Nf3 Bb4+');
    expect(question).toMatchObject({
      step: {
        kind: 'choice',
        prompt: {
          kind: 'key',
          key: 'drills.vision.blindfold.find-move.prompt-black',
          values: { movesEnglish: '2... e6 3. Nf3', movesFrench: '2... e6 3. Cf3' },
        },
        answerId: 'Bb4+',
        feedback: null,
      },
      explanation: {
        kind: 'key',
        key: 'drills.vision.blindfold.find-move.explanation',
        values: { moveEnglish: 'Bb4', moveFrench: 'Fb4' },
      },
    });
    const ids = listChoiceIds(question);
    expect(new Set(ids).size).toBe(4);
    expect(ids.filter((san) => !['Bb4+', 'Ba3', 'Bc5', 'Bd6', 'Be7'].includes(san))).toEqual([]);
    expect(question?.step).toMatchObject({
      choices: expect.arrayContaining([
        { id: 'Bb4+', label: { kind: 'content', text: { en: 'Bb4', fr: 'Fb4' } } },
      ]) as unknown,
    });
  });

  it('offers no other check, and asks nothing when the piece has too few quiet moves', () => {
    const ids = listChoiceIds(askLast('e4 e5 Nf3 f5 Nxe5 d6 Qh5+'));
    expect(ids.filter((san) => san.includes('+'))).toEqual(['Qh5+']);
    expect(askLast('e4 e5 Bc4 d6 Nf3 h6 Bxf7+')).not.toBeNull();
    expect(askLast('e4 d5 e5 f5 h4 h6 Bb5+')).not.toBeNull();
    expect(askLast('e4 d5 e5 d4 Ke2 d3+')).toBeNull();
  });
});
