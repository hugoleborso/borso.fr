import { GradeCountButton } from '@/components/atoms/GradeCountButton';
import type { GradeCount } from '@/games/game-grades.core';

interface GradeCountsProps {
  counts: readonly GradeCount[];
  onShow: (position: number) => void;
}

// @FollowsBlueprint molecule-presentational
export function GradeCounts({ counts, onShow }: GradeCountsProps) {
  if (counts.length === 0) return null;
  return (
    <div className="flex justify-center">
      {counts.map(({ grade, count, nextPosition }) => (
        <GradeCountButton
          key={grade}
          grade={grade}
          count={count}
          onActivate={() => onShow(nextPosition)}
        />
      ))}
    </div>
  );
}
