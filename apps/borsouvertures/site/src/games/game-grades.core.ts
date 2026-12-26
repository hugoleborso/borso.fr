import type { BlunderView, GamePageState } from './game-page.core';
import { selectSideOfPly } from './move-replay.core';
import type { GameAnalysis, MoveGrade, PlayedGame } from './played-game.types';

export const COUNTED_GRADES = [
  'brilliant',
  'great',
  'miss',
  'blunder',
] as const satisfies readonly MoveGrade[];

export type CountedGrade = (typeof COUNTED_GRADES)[number];

export interface GradeCount {
  grade: CountedGrade;
  count: number;
  nextPosition: number;
}

// @FollowsBlueprint core-projection
export function projectShownGrades(
  analysis: GameAnalysis | undefined,
  bookPlies: number,
): MoveGrade[] | null {
  if (analysis?.grades === undefined) return null;
  const kindByPly = new Map(analysis.blunders.map(({ ply, kind }) => [ply, kind]));
  return analysis.grades.map(
    ({ grade }, ply) => kindByPly.get(ply) ?? (ply < bookPlies ? 'book' : grade),
  );
}

export function selectShownGrade(
  grades: readonly MoveGrade[] | null,
  position: number,
): MoveGrade | null {
  return grades?.[position - 1] ?? null;
}

export function listGradeCounts(
  grades: readonly MoveGrade[] | null,
  readerSide: PlayedGame['readerSide'],
  position: number,
): GradeCount[] {
  if (grades === null) return [];
  return COUNTED_GRADES.flatMap((grade) => {
    const positions = [...grades.entries()]
      .filter(([ply, shown]) => shown === grade && selectSideOfPly(ply) === readerSide)
      .map(([ply]) => ply + 1);
    const nextPosition = positions.find((candidate) => candidate > position) ?? positions[0];
    return nextPosition === undefined ? [] : [{ grade, count: positions.length, nextPosition }];
  });
}

export function isGradingOffered(
  state: GamePageState,
  grades: readonly MoveGrade[] | null,
): boolean {
  return grades === null && (state === 'to-replay' || state === 'nothing-to-replay');
}

export function isGradeCountShown(
  shownBlunder: BlunderView | undefined,
  counts: readonly GradeCount[],
): boolean {
  return shownBlunder === undefined && counts.length > 0;
}
