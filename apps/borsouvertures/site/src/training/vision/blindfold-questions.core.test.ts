import { describe, expect, it } from 'vitest';
import { buildLine } from '@/openings-lookup/openings.test-utils';
import type { ChoiceStep } from '../training-card.types';
import { type HiddenMoves, type PlayedLine, playHiddenMoves } from './blindfold-lines.core';
import {
  askCaptures,
  askCheck,
  askCheckingMove,
  type BlindfoldQuestion,
  isAnswerWritten,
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

function isEverySquareWritten(hidden: HiddenMoves): boolean {
  const question = askCaptures(hidden);
  if (question === null) throw new Error('the line asks for captures');
  return isAnswerWritten(question.step, hidden);
}

function getChoices(question: BlindfoldQuestion | null): ChoiceStep['choices'] {
  if (question?.step.kind !== 'choice') throw new Error('the question asks no choice');
  return question.step.choices;
}

function listChoiceIds(question: BlindfoldQuestion | null): string[] {
  return getChoices(question).map(({ id }) => id);
}

describe('isAnswerWritten', () => {
  it('says yes when the moves name every square to tap', () => {
    expect(isEverySquareWritten(hide('e4 d5', 1))).toBe(true);
    expect(isEverySquareWritten(hide('e4 e5 Nf3 d5 d4', 2))).toBe(false);
    expect(isEverySquareWritten(hide('e4 Nf6 Nc3 d5 h3', 1))).toBe(false);
  });

  it('says yes when the moves name the move to find, without its check sign', () => {
    const moves = 'd4 Nf6 c4 e6 Nf3 Bb4+';
    const step = askLast(moves)?.step;
    if (step === undefined) throw new Error('the line asks a move');
    expect(isAnswerWritten(step, hide(moves, 1))).toBe(true);
    expect(isAnswerWritten(step, hide('d4 Nf6 c4 e6 Nf3', 3))).toBe(false);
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
        },
        choices: YES_NO_CHOICES,
        answerId: 'yes',
        feedback: null,
        hiddenMoves: {
          text: { en: '3.\u00a0Qxe5', fr: '3.\u00a0Dxe5' },
          playedAfterAnswerUci: ['h5e5'],
        },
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
        },
        answerSquares: ['d5'],
        feedback: null,
        hiddenMoves: {
          text: { en: '1...\u00a0d5 2.\u00a0Nc3 Nf6', fr: '1...\u00a0d5 2.\u00a0Cc3 Cf6' },
          playedAfterAnswerUci: ['d7d5', 'b1c3', 'g8f6'],
        },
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
  it('asks the move that gives check among other moves of the same piece, and plays it last', () => {
    const question = askLast('d4 Nf6 c4 e6 Nf3 Bb4+');
    expect(question).toMatchObject({
      step: {
        kind: 'choice',
        prompt: {
          kind: 'key',
          key: 'drills.vision.blindfold.find-move.prompt-black',
        },
        answerId: 'Bb4+',
        feedback: null,
        hiddenMoves: {
          text: { en: '2...\u00a0e6 3.\u00a0Nf3', fr: '2...\u00a0e6 3.\u00a0Cf3' },
          playedAfterAnswerUci: ['e7e6', 'g1f3', 'f8b4'],
        },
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
    expect(getChoices(question)).toContainEqual({
      id: 'Bb4+',
      label: { kind: 'content', text: { en: 'Bb4', fr: 'Fb4' } },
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
