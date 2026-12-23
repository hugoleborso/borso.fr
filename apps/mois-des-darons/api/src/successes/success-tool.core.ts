import type { SuccessView } from './success-view.core';

export interface FeedPage {
  readonly count: number;
  readonly skip: number;
}

// @FollowsBlueprint core-projection
export function projectSuccessForTool(success: SuccessView) {
  return {
    id: success.id,
    task: success.task.title,
    member: success.declaredBy.pseudo,
    declaredAt: success.declaredAt,
    points: success.points,
    proof: success.proof,
    isRefused: success.isRefused,
    refusalReason: success.refusalReason,
  };
}

export function projectFeedForTool(successes: readonly SuccessView[], { count, skip }: FeedPage) {
  return {
    total: successes.length,
    successes: successes.slice(skip, skip + count).map(projectSuccessForTool),
  };
}

export function confirmDeclaration(success: SuccessView) {
  return { id: success.id, task: success.task.title, points: success.points };
}
