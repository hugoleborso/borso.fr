import { describe, expect, it } from 'vitest';
import { selectBoardMarkLook } from './board-mark-look.core';
import { selectGradeLook } from './grade-look.core';

// @FollowsBlueprint test-pure-unit
describe('selectBoardMarkLook', () => {
  it('rings an answer recalled, and no other mark', () => {
    expect(selectBoardMarkLook('recalled').ringClass).toContain('animate-board-ring');
    for (const tone of ['missed', 'miss', 'great'] as const) {
      expect(selectBoardMarkLook(tone)).toMatchObject({
        ringClass: 'hidden',
        lateRingClass: 'hidden',
      });
    }
  });

  it('gives a grade its own sign, colour and name, in the place of an answer', () => {
    const grade = selectGradeLook('brilliant');
    const look = selectBoardMarkLook('brilliant');
    expect(look).toMatchObject({ glyphPath: grade.glyphPath, labelKey: 'games.grade.brilliant' });
    expect(look.discClass).toContain('pointer-events-none absolute');
    expect(look.discClass.endsWith(` ${grade.colourClass}`)).toBe(true);
  });

  it('names an answer missed apart from a chance missed', () => {
    expect(selectBoardMarkLook('missed').labelKey).toBe('board.mark.missed');
    expect(selectBoardMarkLook('miss').labelKey).toBe('games.grade.miss');
  });
});
