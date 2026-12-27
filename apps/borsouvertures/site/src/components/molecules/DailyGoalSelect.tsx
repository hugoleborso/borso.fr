import { useTranslation } from 'react-i18next';
import { Select } from '@/components/atoms/Select';
import { listDailyGoalChoices, toDailyGoalChoice } from '@/ratings/daily-goal.core';
import { storeDailyGoal, useGoalOfToday } from '@/ratings/daily-goal.setup';

// @FollowsBlueprint molecule-presentational
export function DailyGoalSelect() {
  const { t } = useTranslation();
  const goal = useGoalOfToday();
  const label = t('top-bar.daily-goal.label');
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 sideways:gap-2">
      <span className="font-bold">{label}</span>
      <Select
        value={String(goal)}
        ariaLabel={label}
        options={listDailyGoalChoices().map((points) => ({
          value: String(points),
          label: t('top-bar.daily-goal.points', { points }),
        }))}
        onSelect={(value) => storeDailyGoal(toDailyGoalChoice(value, goal))}
      />
    </div>
  );
}
