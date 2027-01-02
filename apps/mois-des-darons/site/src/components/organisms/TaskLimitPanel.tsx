/** @Feature tasks */

import type { TaskLimit } from '@domain/competition.types';
import { useTranslation } from 'react-i18next';
import { useChangeTaskLimit } from '../../lib/queries/tasks.queries';
import { selectLimitLabelKey } from '../../lib/task-limit-label.core';
import { FailureNote } from '../atoms/FailureNote';
import { TaskLimitChoice } from '../molecules/TaskLimitChoice';

interface TaskLimitPanelProps {
  readonly taskId: string;
  readonly limit: TaskLimit;
}

// @FollowsBlueprint organism-mutation-panel
export function TaskLimitPanel({ taskId, limit }: TaskLimitPanelProps) {
  const { t } = useTranslation();
  const changeLimit = useChangeTaskLimit(taskId, limit);
  const { variables: pickedLimit = limit } = changeLimit;
  return (
    <div className="flex flex-col gap-2">
      <TaskLimitChoice
        limit={changeLimit.isPending ? pickedLimit : limit}
        onChange={(picked) => {
          changeLimit.mutate(picked);
        }}
      />
      <FailureNote failure={changeLimit.error} refusedValue={t(selectLimitLabelKey(pickedLimit))} />
    </div>
  );
}
