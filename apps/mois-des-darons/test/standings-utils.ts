import type { ScoredSuccess } from '@api/standings/scored-success.core';

interface ScoredSuccessOverrides {
  readonly pseudo?: string;
  readonly title?: string;
  readonly taskId?: string;
  readonly points?: number;
  readonly day?: string;
}

// @FollowsBlueprint test-fixtures-object-mother
export function buildScoredSuccess({
  pseudo = 'Papa Poule',
  title = 'Trier le garage',
  taskId = title,
  points = 10,
  day = '2027-01-12',
}: ScoredSuccessOverrides = {}): ScoredSuccess {
  return {
    task: { id: taskId, title },
    member: { id: pseudo, pseudo, goalPoints: 300, photoVersion: null },
    points,
    day,
  };
}
