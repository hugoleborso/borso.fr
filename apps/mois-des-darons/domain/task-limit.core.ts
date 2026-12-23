import type { TaskLimit } from './competition.types';
import { selectMondayOfWeek, selectParisDay } from './paris-calendar.core';

export const TASK_LIMITS = [
  'once',
  'daily',
  'weekly',
  'unlimited',
] as const satisfies readonly TaskLimit[];

const WHOLE_COMPETITION_KEY = 'competition';

const PERIOD_KEY_BY_LIMIT = {
  once: () => WHOLE_COMPETITION_KEY,
  daily: selectParisDay,
  weekly: (instant) => selectMondayOfWeek(selectParisDay(instant)),
  unlimited: () => null,
} as const satisfies Readonly<Record<TaskLimit, (instant: Date) => string | null>>;

// @FollowsBlueprint core-decision
export function selectPeriodKey(limit: TaskLimit, now: Date): string | null {
  return PERIOD_KEY_BY_LIMIT[limit](now);
}

export function isLimitReached(
  limit: TaskLimit,
  validDeclarations: readonly Date[],
  now: Date,
): boolean {
  const currentPeriodKey = selectPeriodKey(limit, now);
  if (currentPeriodKey === null) return false;
  return validDeclarations.some(
    (declaredAt) => selectPeriodKey(limit, declaredAt) === currentPeriodKey,
  );
}
