/** @Feature tasks */

import type { TaskLimit } from '@domain/competition.types';
import { useChangeTaskLimit } from '../../lib/queries/tasks.queries';
import { FailureNote } from '../atoms/FailureNote';
import { TaskLimitChoice } from '../molecules/TaskLimitChoice';

interface TaskLimitPanelProps {
  readonly taskId: string;
  readonly limit: TaskLimit;
}

// @FollowsBlueprint organism-mutation-panel
export function TaskLimitPanel({ taskId, limit }: TaskLimitPanelProps) {
  const changeLimit = useChangeTaskLimit(taskId);
  return (
    <div className="flex flex-col gap-2">
      <TaskLimitChoice
        limit={changeLimit.isPending ? changeLimit.variables : limit}
        onChange={(picked) => {
          changeLimit.mutate(picked);
        }}
      />
      <FailureNote failure={changeLimit.error} />
    </div>
  );
}
