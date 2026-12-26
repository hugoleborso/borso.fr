import { describe, expect, it } from 'vitest';
import {
  isGradeCountShown,
  isGradingOffered,
  listGradeCounts,
  projectShownGrades,
  selectShownGrade,
} from './game-grades.core';
import { listBlunderViews } from './game-page.core';
import { buildAnalysis, buildBlunder, buildPlayedGame } from './games.test-utils';
import type { MoveGrade } from './played-game.types';

const GRADES = (['best', 'good', 'great', 'excellent', 'best', 'mistake'] as const).map(
  (grade) => ({ grade, loss: 0 }),
);

// @FollowsBlueprint test-pure-unit
describe('projectShownGrades', () => {
  it('has none for a game not analysed, or analysed before the grades', () => {
    expect(projectShownGrades(undefined, 2)).toBeNull();
    expect(projectShownGrades(buildAnalysis(), 2)).toBeNull();
  });

  it('shows the book first, then the grade, and the kind of each replayed move', () => {
    const analysis = buildAnalysis({ blunders: [buildBlunder({ kind: 'miss' })], grades: GRADES });
    expect(projectShownGrades(analysis, 2)).toEqual([
      'book',
      'book',
      'great',
      'excellent',
      'best',
      'miss',
    ]);
  });

  it('shows the book before a blunder or a miss it holds', () => {
    const analysis = buildAnalysis({ blunders: [buildBlunder({ kind: 'miss' })], grades: GRADES });
    expect(projectShownGrades(analysis, 6)).toEqual(Array.from({ length: 6 }, () => 'book'));
    expect(projectShownGrades(analysis, 5)?.at(-1)).toBe('miss');
  });

  it('gives each move of both sides one grade', () => {
    const analysis = buildAnalysis({ blunders: [], grades: GRADES });
    expect(projectShownGrades(analysis, 0)).toEqual(GRADES.map(({ grade }) => grade));
  });
});

describe('selectShownGrade', () => {
  it('reads the move that led to the position', () => {
    expect(selectShownGrade(['best', 'great'], 0)).toBeNull();
    expect(selectShownGrade(['best', 'great'], 2)).toBe('great');
    expect(selectShownGrade(null, 1)).toBeNull();
  });
});

describe('listGradeCounts', () => {
  const grades: MoveGrade[] = ['great', 'blunder', 'brilliant', 'miss', 'great', 'miss', 'best'];

  it('counts the moves of his side only, and leaves out a grade without a move', () => {
    expect(listGradeCounts(grades, 'white', 0)).toEqual([
      { grade: 'brilliant', count: 1, nextPosition: 3 },
      { grade: 'great', count: 2, nextPosition: 1 },
    ]);
    expect(listGradeCounts(grades, 'black', 0)).toEqual([
      { grade: 'miss', count: 2, nextPosition: 4 },
      { grade: 'blunder', count: 1, nextPosition: 2 },
    ]);
    expect(listGradeCounts(null, 'white', 0)).toEqual([]);
  });

  it('goes to the next move of that grade, then back to the first', () => {
    const nextPositions = [0, 1, 4, 5, 7].map(
      (position) => listGradeCounts(grades, 'white', position)[1]?.nextPosition,
    );
    expect(nextPositions).toEqual([1, 5, 5, 1, 1]);
  });
});

describe('isGradeCountShown', () => {
  it('leaves its place to the blunder shown, and needs a count', () => {
    const counts = listGradeCounts(['great'], 'white', 0);
    const [blunder] = listBlunderViews(buildPlayedGame(), buildAnalysis(), new Set());
    expect(isGradeCountShown(undefined, counts)).toBe(true);
    expect(isGradeCountShown(blunder, counts)).toBe(false);
    expect(isGradeCountShown(undefined, [])).toBe(false);
  });
});

describe('isGradingOffered', () => {
  it('offers the grades of a game analysed before them', () => {
    expect(isGradingOffered('to-replay', null)).toBe(true);
    expect(isGradingOffered('nothing-to-replay', null)).toBe(true);
    expect(isGradingOffered('to-replay', [])).toBe(false);
    expect(isGradingOffered('not-analysed', null)).toBe(false);
    expect(isGradingOffered('running', null)).toBe(false);
  });
});
