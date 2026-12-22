import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { Icon } from '@/components/atoms/Icon';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { ShardBurst } from '@/components/atoms/ShardBurst';
import { TrainingGoalBurst } from '@/components/atoms/TrainingGoalBurst';
import { TrainingGoalMeter } from '@/components/atoms/TrainingGoalMeter';
import type { DailyGoal } from '@/training/training-machine.types';
import { selectGoalPercent } from '@/training/training-view.core';

const GOAL_SHARD_COUNT = 48;
const GOAL_SHARD_REACH_PIXELS = 340;

interface TrainingGoalReachedProps {
  dailyGoal: DailyGoal;
  onContinue: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TrainingGoalReached({ dailyGoal, onContinue }: TrainingGoalReachedProps) {
  const { t } = useTranslation();
  const { points, goal } = dailyGoal;
  return (
    <section
      role="status"
      className="fixed inset-0 overflow-hidden z-40 flex flex-col items-center justify-center p-6 bg-goal text-on-goal"
    >
      <TrainingGoalBurst />
      <ShardBurst
        count={GOAL_SHARD_COUNT}
        reachPixels={GOAL_SHARD_REACH_PIXELS}
        duration="calc(var(--motion-goal) * 2)"
      />
      <div className="relative z-30 flex flex-col items-center gap-4 w-full max-w-sm p-6 rounded-card border-(length:--border-card) border-card-edge bg-goal-card text-on-goal-card shadow-card text-center animate-goal-card-in">
        <span className="relative flex items-center justify-center size-28 rounded-badge bg-goal text-on-goal animate-goal-flame">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-badge bg-goal animate-goal-ring motion-reduce:hidden"
          />
          <span className="relative inline-flex animate-flame">
            <Icon name="flame" size="huge" />
          </span>
        </span>
        <DisplayTitle text={t('training.goal.title')} size="celebration" />
        <TrainingGoalMeter
          label={t('training.goal.label')}
          value={t('training.goal.value', { points, goal })}
          percent={selectGoalPercent(points, goal)}
        />
        <p>{t('training.goal.message')}</p>
        <Button label={t('training.goal.continue')} variant="primary" onActivate={onContinue} />
      </div>
    </section>
  );
}
