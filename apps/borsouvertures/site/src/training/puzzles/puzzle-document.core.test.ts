import { describe, expect, it } from 'vitest';
import {
  formatPuzzle,
  parsePuzzle,
  type Puzzle,
  PuzzleFileUnavailableError,
  selectPuzzleFileLoad,
} from './puzzle-document.core';

const URL = '/training/puzzles/tactics.json';
const PUZZLE: Puzzle = {
  puzzleId: '0000D',
  fen: '5rk1/1p3ppp/pq3b2/8/8/1P1Q1N2/P4PPP/3R2K1 w - - 2 27',
  movesUci: ['d3d6', 'f8d8', 'd6d8', 'f6d8'],
  rating: 1460,
  theme: 'fork',
};
const PUZZLE_TEXT =
  '0000D,5rk1/1p3ppp/pq3b2/8/8/1P1Q1N2/P4PPP/3R2K1 w - - 2 27,d3d6 f8d8 d6d8 f6d8,1460,fork';

// @FollowsBlueprint test-pure-unit
describe('formatPuzzle and parsePuzzle', () => {
  it('writes a puzzle as one line', () => {
    expect(formatPuzzle(PUZZLE)).toBe(PUZZLE_TEXT);
  });

  it('reads the line back', () => {
    expect(parsePuzzle(PUZZLE_TEXT)).toEqual(PUZZLE);
  });
});

describe('selectPuzzleFileLoad', () => {
  it('hands over the lines of a file that arrived', () => {
    const body = { puzzles: ['a', 'b'] };
    expect(selectPuzzleFileLoad(URL, { status: 'arrived', body })).toEqual({
      failure: null,
      texts: ['a', 'b'],
    });
  });

  it.each([
    ['the network failed', { status: 'unreachable' }, 'unreachable', false],
    ['the site refused', { status: 'refused', httpStatus: 503 }, '503', true],
    ['there is no body', { status: 'arrived', body: null }, 'invalid', true],
    ['the body is a text', { status: 'arrived', body: 'puzzles' }, 'invalid', true],
    ['the body holds no puzzles', { status: 'arrived', body: {} }, 'invalid', true],
    ['the puzzles are no list', { status: 'arrived', body: { puzzles: 'a' } }, 'invalid', true],
    ['one puzzle is no text', { status: 'arrived', body: { puzzles: ['a', 1] } }, 'invalid', true],
  ] as const)('names the failure when %s', (_label, fetched, status, isFailureReported) => {
    const load = selectPuzzleFileLoad(URL, fetched);
    expect(load).toMatchObject({
      isFailureReported,
      failure: { tags: { status, route: `GET ${URL}` } },
    });
    expect(load.failure).toBeInstanceOf(PuzzleFileUnavailableError);
    expect(load.failure?.name).toBe('PuzzleFileUnavailableError');
    expect(load.failure?.message).toBe(`The puzzle file ${URL} cannot be read (${status}).`);
  });
});
