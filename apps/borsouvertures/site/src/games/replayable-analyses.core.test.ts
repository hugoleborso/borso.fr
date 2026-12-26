import { describe, expect, it } from 'vitest';
import { buildLine } from '@/openings-lookup/openings.test-utils';
import { buildGameBook } from './game-book.core';
import { buildAnalysis, buildBlunder, buildPlayedGame, SCHOLAR_MATE_SAN } from './games.test-utils';
import { dropBookBlunders, listReplayableAnalyses } from './replayable-analyses.core';

const LINE = buildLine(['Scholar', SCHOLAR_MATE_SAN.slice(0, 4).join(' ')]);
const BOOK = buildGameBook([{ id: 'open', name: 'Open', variations: [{ lines: [LINE] }] }]);
const GAME = buildPlayedGame();
const ANALYSIS = buildAnalysis({
  blunders: [1, 3, 4, 5].map((ply) => buildBlunder({ ply })),
  grades: [],
});

function listKeptPlies(answered: string[]): number[] {
  return dropBookBlunders(GAME, ANALYSIS, BOOK, new Set(answered)).blunders.map(({ ply }) => ply);
}

// @FollowsBlueprint test-pure-unit
describe('dropBookBlunders', () => {
  it('drops a blunder the book holds', () => {
    expect(listKeptPlies([])).toEqual([4, 5]);
  });

  it('keeps each blunder of a game analysed before the grades', () => {
    const ungraded = { ...ANALYSIS, grades: undefined };
    expect(dropBookBlunders(GAME, ungraded, BOOK, new Set())).toBe(ungraded);
  });

  it('keeps the one he answered, whose card has points and a due date, and drops the other', () => {
    expect(listKeptPlies(['blunder:chesscom-live-1001-3'])).toEqual([3, 4, 5]);
  });

  it('gives back the same analysis when each blunder is answered', () => {
    const answered = [1, 3, 4, 5].map((ply) => `blunder:chesscom-live-1001-${ply}`);
    expect(dropBookBlunders(GAME, ANALYSIS, BOOK, new Set(answered))).toBe(ANALYSIS);
  });
});

describe('listReplayableAnalyses', () => {
  it('reads each analysis with its game, and leaves one without a game as it is', () => {
    const orphan = buildAnalysis({ id: 'another', grades: [] });
    const [first, second] = listReplayableAnalyses([GAME], [ANALYSIS, orphan], BOOK, new Set());
    expect(first?.blunders.map(({ ply }) => ply)).toEqual([4, 5]);
    expect(second).toBe(orphan);
  });
});
