import { describe, expect, it } from 'vitest';
import english from '@/i18n/en.json';
import french from '@/i18n/fr.json';
import type { MoveGrade } from '@/games/played-game.types';
import { selectGradeLook } from './grade-look.core';

const GRADES = [
  'book',
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
] as const satisfies readonly MoveGrade[];

// @FollowsBlueprint test-pure-unit
describe('selectGradeLook', () => {
  it('gives each grade a sign of its own', () => {
    const signs = GRADES.map((grade) => selectGradeLook(grade).glyphPath);
    expect(signs.every((sign) => sign.startsWith('M'))).toBe(true);
    expect(new Set(signs).size).toBe(GRADES.length);
  });

  it.each(GRADES)('colours and names %s after itself', (grade) => {
    expect(selectGradeLook(grade)).toMatchObject({
      colourClass: `bg-grade-${grade} text-on-grade-${grade}`,
      labelKey: `games.grade.${grade}`,
    });
  });

  it('names a miss and a blunder apart in both languages', () => {
    expect(french.games.grade.miss).toBe('Occasion manquée');
    expect(french.games.grade.blunder).toBe('Gaffe');
    expect([english.games.grade.miss, english.games.grade.blunder]).toEqual(['Miss', 'Blunder']);
    expect(Object.keys(english.games.grade)).toEqual([...GRADES]);
  });
});
