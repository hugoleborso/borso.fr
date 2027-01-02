import type { TaskLimit } from '@domain/competition.types';
import { TASK_LIMITS } from '@domain/task-limit.core';
import { useTranslation } from 'react-i18next';
import { selectLimitLabelKey } from '../../lib/task-limit-label.core';
import { SegmentedChoice } from '../atoms/SegmentedChoice';

interface TaskLimitChoiceProps {
  readonly limit: TaskLimit;
  readonly isSaving?: boolean;
  readonly onChange: (limit: TaskLimit) => void;
}

// @FollowsBlueprint molecule-presentational
export function TaskLimitChoice({ limit, isSaving = false, onChange }: TaskLimitChoiceProps) {
  const { t } = useTranslation();
  return (
    <SegmentedChoice
      variant="grid"
      legend={t('tasks.limit.label')}
      options={TASK_LIMITS.map((value) => ({
        value,
        label: t(selectLimitLabelKey(value)),
        isDisabled: isSaving && value !== limit,
      }))}
      value={limit}
      onChange={onChange}
    />
  );
}
