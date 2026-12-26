import { useTranslation } from 'react-i18next';
import type { MoveGrade } from '@/games/played-game.types';
import { selectGradeLook } from './grade-look.core';
import { GradeSign } from './GradeSign';

interface GradeCountButtonProps {
  grade: MoveGrade;
  count: number;
  onActivate: () => void;
}

// @FollowsBlueprint atom-plain
export function GradeCountButton({ grade, count, onActivate }: GradeCountButtonProps) {
  const { t } = useTranslation();
  const label = t('games.page.grade-count', { grade: t(selectGradeLook(grade).labelKey), count });
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="inline-flex items-center justify-center gap-1 min-w-11 min-h-12 font-bold tabular-nums touch-manipulation"
      onClick={onActivate}
    >
      <GradeSign grade={grade} />
      {count}
    </button>
  );
}
