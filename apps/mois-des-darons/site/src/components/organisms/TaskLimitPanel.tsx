/** @Feature tasks */

import type { TaskLimit } from '@domain/competition.types';
import { useChangeTaskLimit, useLatestLimitPick } from '../../lib/queries/tasks.queries';
import { TaskLimitChoice } from '../molecules/TaskLimitChoice';

interface TaskLimitPanelProps {
  readonly taskId: string;
  readonly limit: TaskLimit;
}

// @FollowsBlueprint organism-mutation-panel
export function TaskLimitPanel({ taskId, limit }: TaskLimitPanelProps) {
  const changeLimit = useChangeTaskLimit(taskId);
  const latestPick = useLatestLimitPick(taskId);
  const isSaving = latestPick?.status === 'pending';
  const pickedLimit = latestPick?.variables?.limit ?? limit;
  return (
    <TaskLimitChoice
      limit={isSaving ? pickedLimit : limit}
      isSaving={isSaving}
      onChange={(picked) => {
        changeLimit.mutate({ limit: picked, seenLimit: limit });
      }}
    />
  );
}
