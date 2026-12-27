import type { CompetitionPhase } from '@domain/competition.types';
import { isLimitReached } from '@domain/task-limit.core';
import type { Success } from '../../lib/queries/successes.queries';
import type { Task } from '../../lib/queries/tasks.queries';

const ADDRESS_NAME_BY_VIEW = {
  'to-do': null,
  voting: 'au-vote',
  discarded: 'ecartees',
} as const;

export type TaskBoardView = keyof typeof ADDRESS_NAME_BY_VIEW;

export const TASK_BOARD_VIEWS = [
  'to-do',
  'voting',
  'discarded',
] as const satisfies readonly TaskBoardView[];

// @FollowsBlueprint core-view-intent
export function parseTaskBoardView(addressName: string | null): TaskBoardView {
  return TASK_BOARD_VIEWS.find((view) => ADDRESS_NAME_BY_VIEW[view] === addressName) ?? 'to-do';
}

export function composeTaskBoardViewName(view: TaskBoardView): string | null {
  return ADDRESS_NAME_BY_VIEW[view];
}

const STATUS_BY_VIEW = {
  'to-do': 'adopted',
  voting: 'voting',
  discarded: 'discarded',
} as const satisfies Readonly<Record<TaskBoardView, Task['status']['kind']>>;

function hasOwnVote(task: Task): boolean {
  return 'ownVote' in task && task.ownVote !== null;
}

export function selectTasksOfView(tasks: readonly Task[], view: TaskBoardView): readonly Task[] {
  return tasks
    .filter((task) => task.status.kind === STATUS_BY_VIEW[view])
    .toSorted((left, right) => Number(hasOwnVote(left)) - Number(hasOwnVote(right)));
}

const LABEL_KEYS_BY_VIEW = {
  'to-do': { title: 'tasks.to-do', empty: 'tasks.empty.to-do' },
  voting: { title: 'tasks.voting', empty: 'tasks.empty.voting' },
  discarded: { title: 'tasks.discarded', empty: 'tasks.empty.discarded' },
} as const satisfies Readonly<Record<TaskBoardView, unknown>>;

export function selectTaskViewLabelKeys(
  view: TaskBoardView,
): (typeof LABEL_KEYS_BY_VIEW)[TaskBoardView] {
  return LABEL_KEYS_BY_VIEW[view];
}

export function canProposeFrom(view: TaskBoardView, phase: CompetitionPhase): boolean {
  return phase !== 'over' && view !== 'discarded';
}

interface DoneTasksReading {
  readonly memberId: string;
  readonly phase: CompetitionPhase;
  readonly now: Date;
}

export function selectDoneTaskIds(
  tasks: readonly Task[],
  successes: readonly Success[],
  { memberId, phase, now }: DoneTasksReading,
): ReadonlySet<string> {
  if (phase !== 'running') return new Set();
  const validSuccesses = successes.filter(
    (success) => success.declaredBy.memberId === memberId && !success.isRefused,
  );
  const doneTasks = tasks.filter((task) => {
    const declarations = validSuccesses
      .filter((success) => success.task.id === task.id)
      .map((success) => new Date(success.declaredAt));
    return isLimitReached(task.limit, declarations, now);
  });
  return new Set(doneTasks.map(({ id }) => id));
}
