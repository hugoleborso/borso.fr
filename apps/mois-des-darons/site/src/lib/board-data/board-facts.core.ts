import type { Dimension } from '@domain/board.types';
import { type CalendarDay, selectParisDay } from '@domain/paris-calendar.core';
import type { BoardMember } from '../queries/boards.queries';
import type { Success } from '../queries/successes.queries';
import type { Task } from '../queries/tasks.queries';

const DAYS_PER_WEEK = 7;

const parisHourFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris',
  hour: 'numeric',
  hourCycle: 'h23',
});

export interface BoardFact extends Readonly<Record<Dimension, string>> {
  readonly points: number;
}

export interface BoardData {
  readonly facts: readonly BoardFact[];
  readonly members: readonly BoardMember[];
  readonly tasks: readonly Pick<Task, 'id' | 'title'>[];
}

function selectWeekday(day: CalendarDay): string {
  const daysSinceSunday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return String(daysSinceSunday === 0 ? DAYS_PER_WEEK : daysSinceSunday);
}

function selectParisHour(instant: Date): string {
  return String(Number(parisHourFormat.format(instant)));
}

// @FollowsBlueprint core-projection
export function buildBoardFacts(
  successes: readonly Success[],
  tasks: readonly Pick<Task, 'id' | 'limit' | 'proposedBy'>[],
): readonly BoardFact[] {
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  return successes.flatMap(({ task: { id: taskId }, isRefused, ...success }) => {
    const task = taskById.get(taskId);
    if (task === undefined || isRefused) return [];
    const declaredAt = new Date(success.declaredAt);
    const day = selectParisDay(declaredAt);
    return [
      {
        points: success.points,
        day,
        weekday: selectWeekday(day),
        hour: selectParisHour(declaredAt),
        member: success.declaredBy.memberId,
        task: taskId,
        limit: task.limit,
        proof: success.proof === 'none' ? 'without' : 'with',
        proposer: task.proposedBy.memberId,
      },
    ];
  });
}
