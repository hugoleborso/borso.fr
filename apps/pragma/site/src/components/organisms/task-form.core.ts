/** @Feature tasks */

import type { TaskStatus } from '@domain/task-status.core';
import {
  closeTaskDraft,
  type OpenedTask,
  type TaskDraft,
  type TaskFormShape,
} from '../../routes/band/band-tasks.core';
import type { IconName } from '../atoms/Icon';

// @FollowsBlueprint core-lookup-table
export const TASK_STATUS_ICON = {
  todo: 'tasks',
  doing: 'play',
  done: 'check',
} as const satisfies Readonly<Record<TaskStatus, IconName>>;

export interface ClosedTaskForm {
  readonly isDirty: boolean;
  readonly values: TaskFormShape;
}

// @FollowsBlueprint core-decision
export function selectDraftToKeep(
  { isDirty, values }: ClosedTaskForm,
  savedValues: TaskFormShape | null,
  seen: OpenedTask['seen'],
  keptDraft: TaskDraft | null,
): TaskDraft | null {
  if (!isDirty || values === savedValues) return null;
  return closeTaskDraft(seen, values, keptDraft);
}
