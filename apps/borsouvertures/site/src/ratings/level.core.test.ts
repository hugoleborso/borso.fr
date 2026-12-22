import { describe, expect, it } from 'vitest';
import { LEVELS, projectLevel } from './level.core';

// @FollowsBlueprint test-pure-unit
describe('projectLevel', () => {
  it('starts as a pawn', () => {
    expect(projectLevel(0)).toEqual({
      level: 1,
      nameKey: 'progress.level-name.pawn',
      pointsIntoLevel: 0,
      pointsToNextLevel: 60,
      percent: 0,
    });
  });

  it('stays a pawn one point before the second level', () => {
    expect(projectLevel(59)).toEqual({
      level: 1,
      nameKey: 'progress.level-name.pawn',
      pointsIntoLevel: 59,
      pointsToNextLevel: 1,
      percent: 98,
    });
  });

  it('gives the knight at exactly 60 points', () => {
    expect(projectLevel(60)).toEqual({
      level: 2,
      nameKey: 'progress.level-name.knight',
      pointsIntoLevel: 0,
      pointsToNextLevel: 120,
      percent: 0,
    });
  });

  it('measures the way through a level from where that level starts', () => {
    expect(projectLevel(120).percent).toBe(50);
  });

  it('has no next level after the last', () => {
    expect(projectLevel(20_000)).toEqual({
      level: 12,
      nameKey: 'progress.level-name.legend',
      pointsIntoLevel: 1000,
      pointsToNextLevel: null,
      percent: 100,
    });
  });

  it('asks more points at each level', () => {
    const widths = LEVELS.slice(1).map((level, index) => level.startsAt - projectWidth(index));
    expect(widths).toEqual(widths.toSorted((left, right) => left - right));
    expect(new Set(widths).size).toBe(11);
  });
});

function projectWidth(index: number): number {
  return LEVELS[index]?.startsAt ?? 0;
}
