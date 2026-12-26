import type { MoveGrade } from '@/games/played-game.types';

export interface GradeLook {
  colourClass: string;
  glyphPath: string;
  labelKey: `games.grade.${MoveGrade}`;
}

const LOOK_BY_GRADE: Record<MoveGrade, GradeLook> = {
  book: {
    colourClass: 'bg-grade-book text-on-grade-book',
    glyphPath:
      'M12 8c-2-1.4-4.4-1.6-6.5-1.2v9.6c2.1-.4 4.5-.2 6.5 1.2 2-1.4 4.4-1.6 6.5-1.2V6.8C16.4 6.4 14 6.6 12 8zM12 8v9.6',
    labelKey: 'games.grade.book',
  },
  brilliant: {
    colourClass: 'bg-grade-brilliant text-on-grade-brilliant',
    glyphPath: 'M9 5.5v7.5M9 18h.01M15 5.5v7.5M15 18h.01',
    labelKey: 'games.grade.brilliant',
  },
  great: {
    colourClass: 'bg-grade-great text-on-grade-great',
    glyphPath: 'M12 5.5v7.5M12 18h.01',
    labelKey: 'games.grade.great',
  },
  best: {
    colourClass: 'bg-grade-best text-on-grade-best',
    glyphPath: 'M12 5.5l2 4.3 4.7.6-3.5 3.2.9 4.7-4.1-2.3-4.1 2.3.9-4.7-3.5-3.2 4.7-.6zM12 11v2',
    labelKey: 'games.grade.best',
  },
  excellent: {
    colourClass: 'bg-grade-excellent text-on-grade-excellent',
    glyphPath: 'M4 12.5l3.2 3.5 5.8-7.5M12 15.2l.8.8 6.2-7.5',
    labelKey: 'games.grade.excellent',
  },
  good: {
    colourClass: 'bg-grade-good text-on-grade-good',
    glyphPath: 'M6.5 12.5l3.7 3.7 7.3-8',
    labelKey: 'games.grade.good',
  },
  inaccuracy: {
    colourClass: 'bg-grade-inaccuracy text-on-grade-inaccuracy',
    glyphPath:
      'M6 8.6a2.8 2.8 0 1 1 4.2 2.4c-.9.5-1.4 1-1.4 2.2M8.8 18h.01M16.5 5.8v7.4M16.5 18h.01',
    labelKey: 'games.grade.inaccuracy',
  },
  mistake: {
    colourClass: 'bg-grade-mistake text-on-grade-mistake',
    glyphPath: 'M8.6 8.8a3.4 3.4 0 1 1 5.1 3c-1.1.6-1.7 1.2-1.7 2.2M12 18h.01',
    labelKey: 'games.grade.mistake',
  },
  miss: {
    colourClass: 'bg-grade-miss text-on-grade-miss',
    glyphPath: 'M8 8l8 8M16 8l-8 8',
    labelKey: 'games.grade.miss',
  },
  blunder: {
    colourClass: 'bg-grade-blunder text-on-grade-blunder',
    glyphPath:
      'M4.6 8.6a2.7 2.7 0 1 1 4 2.4c-.9.5-1.3 1-1.3 2.2M7.3 18h.01M14 8.6a2.7 2.7 0 1 1 4 2.4c-.9.5-1.3 1-1.3 2.2M16.7 18h.01',
    labelKey: 'games.grade.blunder',
  },
};

// @FollowsBlueprint core-appearance
export function selectGradeLook(grade: MoveGrade): GradeLook {
  return LOOK_BY_GRADE[grade];
}
