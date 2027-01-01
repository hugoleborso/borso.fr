/** @Feature band */

import type { ReadOutcome } from '../../lib/read-outcome.utils';
import type { MemberTaskGroup, TaskShape } from './band-tasks.core';

export interface TasksPageFacts {
  readonly outcome: ReadOutcome;
  readonly isOwnTasksShown: boolean;
  readonly ownTasks: readonly TaskShape[];
  readonly pickedGroup: MemberTaskGroup | null;
}

export interface TasksPageList {
  readonly memberName: string | null;
  readonly tasks: readonly TaskShape[];
  readonly emptyMessageKey: 'band.noTaskOfMine' | 'tasks.emptyColumn';
}

export interface TasksPageView {
  readonly pickedMember: Pick<MemberTaskGroup, 'memberId'> | null;
  readonly list: TasksPageList | null;
}

const NOTHING_READ: TasksPageView = { pickedMember: null, list: null };

// @FollowsBlueprint core-view-projection
export function describeTasksPage(facts: TasksPageFacts): TasksPageView {
  const { outcome, isOwnTasksShown, ownTasks, pickedGroup } = facts;
  if (outcome !== 'read') return NOTHING_READ;
  if (isOwnTasksShown) {
    const list = {
      memberName: null,
      tasks: ownTasks,
      emptyMessageKey: 'band.noTaskOfMine',
    } as const;
    return { pickedMember: null, list };
  }
  if (pickedGroup === null) return NOTHING_READ;
  const { memberId, memberName, tasks } = pickedGroup;
  return {
    pickedMember: { memberId },
    list: { memberName, tasks, emptyMessageKey: 'tasks.emptyColumn' },
  };
}
