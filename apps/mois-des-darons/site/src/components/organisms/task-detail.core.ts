import type { CompetitionPhase, TaskLimit, Vote } from '@domain/competition.types';
import { selectTimeLeft } from '../../lib/countdown.core';
import type { Task } from '../../lib/queries/tasks.queries';

export interface TaskReader {
  readonly memberId: string;
  readonly isAdmin: boolean;
  readonly phase: CompetitionPhase;
  readonly now: Date;
}

export type VoteSection =
  | { readonly kind: 'none' }
  | { readonly kind: 'own'; readonly ownVote: Vote | null; readonly canVote: boolean }
  | { readonly kind: 'revealed'; readonly votes: Extract<Task, { votes: unknown }>['votes'] };

function isVoteOpen({ status }: Task, now: Date): boolean {
  return status.kind === 'voting' && selectTimeLeft(status.closesAt, now)?.unit !== 'none';
}

// @FollowsBlueprint core-view-intent
export function selectVoteSection(task: Task, { isAdmin, phase, now }: TaskReader): VoteSection {
  if ('votes' in task) {
    return task.votes.length === 0 ? { kind: 'none' } : { kind: 'revealed', votes: task.votes };
  }
  const canVote = isAdmin && phase !== 'over' && isVoteOpen(task, now);
  if (!canVote && task.ownVote === null) return { kind: 'none' };
  return { kind: 'own', ownVote: task.ownVote, canVote };
}

export function canChangeLimit(task: Task, { isAdmin, phase }: TaskReader): boolean {
  return isAdmin && phase !== 'over' && task.status.kind !== 'discarded';
}

export function canDeleteTask(task: Task, { memberId, phase, now }: TaskReader): boolean {
  return task.proposedBy.memberId === memberId && phase !== 'over' && isVoteOpen(task, now);
}

export type DeclarationStep = 'none' | 'done' | 'declare';

export function selectDeclarationStep(
  task: Task,
  isDone: boolean,
  phase: CompetitionPhase,
): DeclarationStep {
  if (task.status.kind !== 'adopted' || phase !== 'running') return 'none';
  return isDone ? 'done' : 'declare';
}

const DONE_KEY_BY_LIMIT = {
  once: 'tasks.done.once',
  daily: 'tasks.done.daily',
  weekly: 'tasks.done.weekly',
  unlimited: 'tasks.done.once',
} as const satisfies Readonly<Record<TaskLimit, string>>;

export function selectDoneLabelKey(limit: TaskLimit): (typeof DONE_KEY_BY_LIMIT)[TaskLimit] {
  return DONE_KEY_BY_LIMIT[limit];
}

export interface TaskDetailState {
  readonly isDone: boolean;
  readonly isChangingLimit: boolean;
}

export interface TaskDetailView {
  readonly isLimitOpen: boolean;
  readonly isLimitPanelShown: boolean;
  readonly canDelete: boolean;
  readonly voteSection: VoteSection;
  readonly declarationStep: DeclarationStep;
}

// @FollowsBlueprint core-view-projection
export function describeTaskDetail(
  task: Task,
  reader: TaskReader,
  { isDone, isChangingLimit }: TaskDetailState,
): TaskDetailView {
  const isLimitOpen = canChangeLimit(task, reader);
  return {
    isLimitOpen,
    isLimitPanelShown: isLimitOpen && isChangingLimit,
    canDelete: canDeleteTask(task, reader) && !isChangingLimit,
    voteSection: selectVoteSection(task, reader),
    declarationStep: selectDeclarationStep(task, isDone, reader.phase),
  };
}
