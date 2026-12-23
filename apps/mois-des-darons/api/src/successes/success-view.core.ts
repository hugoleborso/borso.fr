import type { ProofAccess } from '@domain/competition.types';
import { selectPhotoVersion } from '../photos/photo-key.core';
import type { TaskView } from '../tasks/task-view.core';
import {
  isAuthorOrAdmin,
  type ProofFacts,
  selectProofAccess,
  type SuccessViewer,
} from './proof-access.core';

export interface StoredSuccess extends ProofFacts {
  readonly id: string;
  readonly taskId: string;
  readonly memberPseudo: string;
  readonly memberPhotoKey: string | null;
  readonly declaredAt: Date;
  readonly refusalReason: string | null;
}

export interface SuccessView {
  readonly id: string;
  readonly task: { readonly id: string; readonly title: string };
  readonly declaredBy: {
    readonly memberId: string;
    readonly pseudo: string;
    readonly photoVersion: string | null;
  };
  readonly declaredAt: string;
  readonly points: number;
  readonly proof: ProofAccess;
  readonly isProofAdminsOnly: boolean;
  readonly isRefused: boolean;
  readonly refusalReason?: string;
}

function projectSuccess(
  success: StoredSuccess,
  task: Pick<TaskView, 'id' | 'title'>,
  points: number,
  viewer: SuccessViewer,
): SuccessView {
  const facts: SuccessView = {
    id: success.id,
    task: { id: task.id, title: task.title },
    declaredBy: {
      memberId: success.memberId,
      pseudo: success.memberPseudo,
      photoVersion: selectPhotoVersion(success.memberPhotoKey),
    },
    declaredAt: success.declaredAt.toISOString(),
    points,
    proof: selectProofAccess(success, viewer),
    isProofAdminsOnly: success.isProofAdminsOnly,
    isRefused: success.refusalReason !== null,
  };
  if (success.refusalReason === null || !isAuthorOrAdmin(success, viewer)) return facts;
  return { ...facts, refusalReason: success.refusalReason };
}

// @FollowsBlueprint core-view-hiding-what-only-one-reader-may-see
export function projectSuccesses(
  successes: readonly StoredSuccess[],
  tasks: readonly TaskView[],
  viewer: SuccessViewer,
): readonly SuccessView[] {
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  return successes.flatMap((success) => {
    const task = taskById.get(success.taskId);
    if (task?.status.kind !== 'adopted') return [];
    return [projectSuccess(success, task, task.status.points, viewer)];
  });
}
