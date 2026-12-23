import type { TaskLimit } from '@domain/competition.types';
import { isLimitReached } from '@domain/task-limit.core';

interface ListedTask {
  readonly id: string;
  readonly title: string;
  readonly limit: TaskLimit;
  readonly status:
    | { readonly kind: 'adopted'; readonly points: number }
    | { readonly kind: 'voting' | 'discarded' };
}

interface ListedSuccess {
  readonly task: { readonly id: string };
  readonly declaredBy: { readonly memberId: string };
  readonly declaredAt: string;
  readonly isRefused: boolean;
}

interface Declarer {
  readonly memberId: string;
  readonly now: string;
}

export interface TaskChoice {
  readonly id: string;
  readonly title: string;
  readonly points: number;
  readonly isDone: boolean;
}

// @FollowsBlueprint core-projection
export function listTaskChoices(
  tasks: readonly ListedTask[],
  successes: readonly ListedSuccess[],
  { memberId, now }: Declarer,
): readonly TaskChoice[] {
  const ownValidSuccesses = successes.filter(
    (success) => success.declaredBy.memberId === memberId && !success.isRefused,
  );
  const choices = tasks.flatMap(({ id, title, limit, status }) => {
    if (status.kind !== 'adopted') return [];
    const declarations = ownValidSuccesses
      .filter((success) => success.task.id === id)
      .map((success) => new Date(success.declaredAt));
    const isDone = isLimitReached(limit, declarations, new Date(now));
    return [{ id, title, points: status.points, isDone }];
  });
  return choices.toSorted((left, right) => Number(left.isDone) - Number(right.isDone));
}

export function pickOpenChoice(
  choices: readonly TaskChoice[],
  taskId: string | null,
): TaskChoice | null {
  return choices.find((choice) => choice.id === taskId && !choice.isDone) ?? null;
}
