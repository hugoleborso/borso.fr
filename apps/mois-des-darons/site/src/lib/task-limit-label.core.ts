import type { TaskLimit } from '@domain/competition.types';

const LABEL_KEY_BY_LIMIT = {
  once: 'tasks.limit.once',
  daily: 'tasks.limit.daily',
  weekly: 'tasks.limit.weekly',
  unlimited: 'tasks.limit.unlimited',
} as const satisfies Readonly<Record<TaskLimit, string>>;

// @FollowsBlueprint core-label-key
export function selectLimitLabelKey(limit: TaskLimit): (typeof LABEL_KEY_BY_LIMIT)[TaskLimit] {
  return LABEL_KEY_BY_LIMIT[limit];
}
