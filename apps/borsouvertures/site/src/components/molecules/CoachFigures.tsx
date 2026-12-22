import { useTranslation } from 'react-i18next';
import type { ProgressSnapshot } from '@/coach/celebration.core';
import { CountUp } from '@/components/atoms/CountUp';
import { Icon } from '@/components/atoms/Icon';
import { TrainingGoalMeter } from '@/components/atoms/TrainingGoalMeter';
import type { ValueByFlag } from '@/lib/componentTable.types';
import { selectGoalPercent } from '@/training/training-view.core';

interface CoachFiguresProps {
  progress: ProgressSnapshot;
}

const FLAME_CLASS_BY_LIT: ValueByFlag<string> = {
  true: 'inline-flex motion-safe:animate-flame',
  false: 'inline-flex opacity-50',
};

// @FollowsBlueprint molecule-presentational
export function CoachFigures({ progress }: CoachFiguresProps) {
  const { t } = useTranslation();
  const { goal, streakDays, level, levelNameKey } = progress;
  const days = t('coach.home.streak', { count: streakDays });
  return (
    <section className="flex items-center gap-4">
      <div
        role="img"
        aria-label={t('coach.home.streak-label', { days })}
        className="flex items-center gap-1 text-2xl font-heading font-heavy tabular-nums"
      >
        <span className={FLAME_CLASS_BY_LIT[`${streakDays > 0}`]}>
          <Icon name="flame" size="large" />
        </span>
        {streakDays}
      </div>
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
      <div
        role="img"
        aria-label={t('coach.home.level-label', { level, name: t(levelNameKey) })}
        className="flex flex-col items-center shrink-0 text-2xl font-heading font-heavy leading-none tabular-nums"
      >
        <span className="text-sm font-sans font-bold leading-tight">{t('coach.home.level')}</span>
        {level}
      </div>
    </section>
  );
}
