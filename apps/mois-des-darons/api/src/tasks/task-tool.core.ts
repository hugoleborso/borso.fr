import type { TaskStatus, Vote } from '@domain/competition.types';
import { isLimitReached } from '@domain/task-limit.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import type { SuccessView } from '../successes/success-view.core';
import type { TaskReading, TaskView } from './task-view.core';

const FRENCH = 'fr';

function isTitled(title: string, reference: string): boolean {
  return title.localeCompare(reference, FRENCH, { sensitivity: 'base' }) === 0;
}

// @FollowsBlueprint core-decision
export function pickTaskId(
  tasks: readonly Pick<TaskView, 'id' | 'title'>[],
  reference: string,
): string {
  const [match, ...others] = tasks.filter(
    (task) => task.id === reference || isTitled(task.title, reference),
  );
  if (match === undefined) throw new CompetitionRefusalError('task-not-found');
  if (others.length > 0) throw new CompetitionRefusalError('task-title-ambiguous');
  return match.id;
}

function describeVote(vote: Vote): number | 'refusal' {
  return vote.kind === 'points' ? vote.points : vote.kind;
}

// @FollowsBlueprint core-projection
export function projectTaskForTool(task: TaskView) {
  const facts = {
    id: task.id,
    title: task.title,
    detail: task.detail,
    limit: task.limit,
    proposedBy: task.proposedBy.pseudo,
    status: task.status,
  };
  if ('votes' in task) {
    const votes: Readonly<Record<string, number | 'refusal'>> = Object.fromEntries(
      task.votes.map(({ adminPseudo, vote }) => [adminPseudo, describeVote(vote)] as const),
    );
    return { ...facts, votes };
  }
  return { ...facts, ownVote: task.ownVote === null ? null : describeVote(task.ownVote) };
}

export function confirmProposal(task: TaskView) {
  return { id: task.id, title: task.title, status: task.status };
}

function isDoneForNow(
  task: TaskView,
  successes: readonly SuccessView[],
  { viewerId, now }: TaskReading,
): boolean {
  const declarations = successes
    .filter(
      (success) =>
        success.task.id === task.id &&
        success.declaredBy.memberId === viewerId &&
        !success.isRefused,
    )
    .map((success) => new Date(success.declaredAt));
  return isLimitReached(task.limit, declarations, now);
}

function hasNamesake(task: TaskView, tasks: readonly TaskView[]): boolean {
  return tasks.some((other) => other.id !== task.id && isTitled(other.title, task.title));
}

export function projectTasksForTool(
  tasks: readonly TaskView[],
  successes: readonly SuccessView[],
  status: TaskStatus['kind'] | undefined,
  reading: TaskReading,
) {
  return tasks
    .filter((task) => status === undefined || task.status.kind === status)
    .map((task) => {
      const { id, ...facts } = projectTaskForTool(task);
      const view = hasNamesake(task, tasks) ? { id, ...facts } : facts;
      if (task.status.kind !== 'adopted') return view;
      return { ...view, isDoneForNow: isDoneForNow(task, successes, reading) };
    });
}
