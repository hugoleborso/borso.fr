import { type CalendarDay, selectParisDay } from '@domain/paris-calendar.core';
import { selectPhotoVersion } from '../photos/photo-key.core';
import type { TaskView } from '../tasks/task-view.core';

export interface ValidSuccess {
  readonly taskId: string;
  readonly memberId: string;
  readonly memberPseudo: string;
  readonly goalPoints: number | null;
  readonly photoKey: string | null;
  readonly declaredAt: Date;
}

export interface ScoringMember {
  readonly id: string;
  readonly pseudo: string;
  readonly goalPoints: number | null;
  readonly photoVersion: string | null;
}

export interface ScoredSuccess {
  readonly task: { readonly id: string; readonly title: string };
  readonly member: ScoringMember;
  readonly points: number;
  readonly day: CalendarDay;
}

export type SuccessGroup = readonly [ScoredSuccess, ...ScoredSuccess[]];

// @FollowsBlueprint core-projection
export function scoreSuccesses(
  successes: readonly ValidSuccess[],
  tasks: readonly TaskView[],
): readonly ScoredSuccess[] {
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  return successes.flatMap((success) => {
    const task = taskById.get(success.taskId);
    if (task?.status.kind !== 'adopted') return [];
    return [
      {
        task: { id: task.id, title: task.title },
        member: {
          id: success.memberId,
          pseudo: success.memberPseudo,
          goalPoints: success.goalPoints,
          photoVersion: selectPhotoVersion(success.photoKey),
        },
        points: task.status.points,
        day: selectParisDay(success.declaredAt),
      },
    ];
  });
}

export function groupSuccesses(
  successes: readonly ScoredSuccess[],
  selectKey: (success: ScoredSuccess) => string,
): readonly SuccessGroup[] {
  const groupByKey = new Map<string, [ScoredSuccess, ...ScoredSuccess[]]>();
  for (const success of successes) {
    const key = selectKey(success);
    const group = groupByKey.get(key);
    if (group === undefined) groupByKey.set(key, [success]);
    else group.push(success);
  }
  return [...groupByKey.values()];
}

export function sumPoints(successes: readonly ScoredSuccess[]): number {
  return successes.reduce((sum, success) => sum + success.points, 0);
}

export function compareInFrenchOrder(left: string, right: string): number {
  return left.localeCompare(right, 'fr');
}
