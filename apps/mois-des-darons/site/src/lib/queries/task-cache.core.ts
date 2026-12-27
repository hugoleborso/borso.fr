import { ApiError } from '../api-failure.core';
import type { Task } from './tasks.queries';

const OVERDUE_VOTE_REFRESH_MILLISECONDS = 5_000;

interface KnownTasks {
  readonly tasks: readonly Task[];
}

// @FollowsBlueprint core-projection
export function writeTask(known: KnownTasks | undefined, task: Task): KnownTasks | undefined {
  if (known === undefined) return undefined;
  const isKnown = known.tasks.some(({ id }) => id === task.id);
  if (!isKnown) return { tasks: [task, ...known.tasks] };
  return { tasks: known.tasks.map((candidate) => (candidate.id === task.id ? task : candidate)) };
}

export function removeTask(known: KnownTasks | undefined, taskId: string): KnownTasks | undefined {
  if (known === undefined) return undefined;
  return { tasks: known.tasks.filter(({ id }) => id !== taskId) };
}

export function isTaskGone(failure: unknown): boolean {
  return failure instanceof ApiError && failure.code === 'task-not-found';
}

export function selectRefreshDelay(tasks: readonly Task[], now: Date | null): number | false {
  if (now === null) return false;
  const closings = tasks.flatMap(({ status }) =>
    status.kind === 'voting' && status.closesAt !== null ? [Date.parse(status.closesAt)] : [],
  );
  return Math.min(...closings) <= now.getTime() ? OVERDUE_VOTE_REFRESH_MILLISECONDS : false;
}
