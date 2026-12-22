import { useTranslation } from 'react-i18next';
import { Card } from '@/components/atoms/Card';
import { StatusItem } from '@/components/atoms/StatusItem';
import { TrainingGoalMeter } from '@/components/atoms/TrainingGoalMeter';
import type { LevelProgress } from '@/ratings/level.core';
import { StreakBadge } from './StreakBadge';

interface ProgressLevelProps {
  total: number;
  level: LevelProgress;
  streakDays: number;
}

// @FollowsBlueprint molecule-presentational
export function ProgressLevel({ total, level, streakDays }: ProgressLevelProps) {
  const { t } = useTranslation();
  const { pointsToNextLevel } = level;
  return (
    <Card>
      <div className="flex flex-col gap-1 py-3">
        <TrainingGoalMeter
          label={t('progress.level', { level: level.level, name: t(level.nameKey) })}
          value={null}
          percent={level.percent}
        />
        <p className="text-sm">
          {pointsToNextLevel === null
            ? t('progress.last-level')
            : t('progress.to-next-level', { count: pointsToNextLevel })}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-rule">
        <div>
          <StatusItem label={t('progress.total-points')} value={String(total)} />
        </div>
        <div>
          <StreakBadge streakDays={streakDays} />
        </div>
      </div>
    </Card>
  );
}
