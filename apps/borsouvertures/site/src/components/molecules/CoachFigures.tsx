import { useTranslation } from 'react-i18next';
import type { ProgressSnapshot } from '@/coach/celebration.core';
import { CountUp } from '@/components/atoms/CountUp';
import { StatBadge } from '@/components/atoms/StatBadge';
import { TrainingGoalMeter } from '@/components/atoms/TrainingGoalMeter';
import { selectGoalPercent } from '@/training/training-view.core';

interface CoachFiguresProps {
  progress: ProgressSnapshot;
}

// @FollowsBlueprint molecule-presentational
export function CoachFigures({ progress }: CoachFiguresProps) {
  const { t } = useTranslation();
  const { goal, streakDays, level, levelNameKey } = progress;
  const days = t('coach.home.streak', { count: streakDays });
  return (
    <section className="flex items-center gap-3 max-[22rem]:gap-2 sideways:col-span-2">
      <StatBadge
        kind="flame"
        name={t('coach.home.streak-label', { days })}
        label={days}
        value={String(streakDays)}
        isLit={streakDays > 0}
      />
      <TrainingGoalMeter
        label={t('coach.home.today')}
        value={
          <CountUp
            value={goal.points}
            startFrom={0}
            format={(points) => t('coach.home.today-points', { points, goal: goal.goal })}
          />
        }
        percent={selectGoalPercent(goal.points, goal.goal)}
      />
      <StatBadge
        kind="level"
        name={t('coach.home.level-label', { level, name: t(levelNameKey) })}
        label={t('coach.home.level')}
        value={String(level)}
      />
    </section>
  );
}
