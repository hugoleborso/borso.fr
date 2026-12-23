import { listDaysThrough, selectParisDay } from '@domain/paris-calendar.core';

// @FollowsBlueprint core-countdown-from-two-instants
export function countDaysLeft(now: string, startsAt: string): number {
  const daysThrough = listDaysThrough(
    selectParisDay(new Date(now)),
    selectParisDay(new Date(startsAt)),
  );
  return daysThrough.length - 1;
}

export function countReadyTasks(
  tasks: readonly { readonly status: { readonly kind: string } }[],
): number {
  return tasks.filter((task) => task.status.kind === 'adopted').length;
}
