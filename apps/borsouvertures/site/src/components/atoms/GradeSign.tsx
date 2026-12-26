import type { MoveGrade } from '@/games/played-game.types';
import { selectGradeLook } from './grade-look.core';

interface GradeSignProps {
  grade: MoveGrade;
}

const SIGN_SIZE = 20;

// @FollowsBlueprint atom-plain
export function GradeSign({ grade }: GradeSignProps) {
  const { colourClass, glyphPath } = selectGradeLook(grade);
  return (
    <span className="inline-flex shrink-0 overflow-hidden rounded-badge">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        width={SIGN_SIZE}
        height={SIGN_SIZE}
        className={colourClass}
      >
        <path d={glyphPath} />
      </svg>
    </span>
  );
}
