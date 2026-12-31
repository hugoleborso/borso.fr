import type { RevealedVote, TaskLimit, TaskStatus, Vote } from '@domain/competition.types';
import { decideTaskStatus } from '@domain/task-status.core';
import { selectFirstPointsAt } from './first-points.core';

type OpenStatus = Extract<TaskStatus, { kind: 'voting' }>;
type ClosedStatus = Exclude<TaskStatus, OpenStatus>;

export interface StoredTask {
  readonly id: string;
  readonly title: string;
  readonly detail: string | null;
  readonly limit: TaskLimit;
  readonly proposedBy: string;
  readonly proposerPseudo: string;
  readonly submittedAt: Date;
  readonly firstPointsAt: Date | null;
}

export interface StoredVote {
  readonly taskId: string;
  readonly adminId: string;
  readonly adminPseudo: string;
  readonly kind: Vote['kind'];
  readonly points: number | null;
  readonly castAt: Date;
}

export interface TaskReading {
  readonly viewerId: string;
  readonly now: Date;
}

interface TaskFacts {
  readonly id: string;
  readonly title: string;
  readonly detail: string | null;
  readonly limit: TaskLimit;
  readonly proposedBy: { readonly memberId: string; readonly pseudo: string };
  readonly submittedAt: string;
}

export interface NamedVote extends RevealedVote {
  readonly adminPseudo: string;
}

export interface OpenTaskView extends TaskFacts {
  readonly status: { readonly kind: OpenStatus['kind']; readonly closesAt: string | null };
  readonly ownVote: Vote | null;
}

export interface ClosedTaskView extends TaskFacts {
  readonly status: ClosedStatus;
  readonly votes: readonly NamedVote[];
}

export type TaskView = OpenTaskView | ClosedTaskView;

export function readVote(stored: Pick<StoredVote, 'kind' | 'points'>): Vote {
  if (stored.kind === 'refusal') return { kind: 'refusal' };
  // eslint-disable-next-line borso/no-own-failure-on-caller-values -- votes.repository.ts reads this row, and votePointsSchema checked the request that wrote it
  if (stored.points === null) throw new Error('a points vote was stored without its points');
  return { kind: 'points', points: stored.points };
}

function revealVote(stored: StoredVote): NamedVote {
  return { adminId: stored.adminId, adminPseudo: stored.adminPseudo, vote: readVote(stored) };
}

// @FollowsBlueprint core-view-hiding-what-only-one-reader-may-see
export function projectTask(
  task: StoredTask,
  votes: readonly StoredVote[],
  reading: TaskReading,
): TaskView {
  const votesOfTask = votes.filter((vote) => vote.taskId === task.id);
  const facts: TaskFacts = {
    id: task.id,
    title: task.title,
    detail: task.detail,
    limit: task.limit,
    proposedBy: { memberId: task.proposedBy, pseudo: task.proposerPseudo },
    submittedAt: task.submittedAt.toISOString(),
  };
  const status = decideTaskStatus(
    votesOfTask.map(readVote),
    selectFirstPointsAt(task, votesOfTask),
    reading.now,
  );
  if (status.kind !== 'voting') return { ...facts, status, votes: votesOfTask.map(revealVote) };

  const ownVote = votesOfTask.find((vote) => vote.adminId === reading.viewerId);
  return {
    ...facts,
    status: { kind: status.kind, closesAt: status.closesAt?.toISOString() ?? null },
    ownVote: ownVote === undefined ? null : readVote(ownVote),
  };
}
