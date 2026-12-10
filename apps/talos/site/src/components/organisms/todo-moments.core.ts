import { selectWeekEnd } from '../../lib/calendar-day.utils';
import type { TodoMoment } from './today-agenda.core';

export interface MomentTodo {
  readonly done: boolean;
  readonly dueDate?: string;
  readonly doneOn?: string;
}

export interface MomentGroup<Todo> {
  readonly moment: TodoMoment;
  readonly todos: Todo[];
  readonly openCount: number;
}

const MOMENTS: readonly TodoMoment[] = ['today', 'week', 'later', 'undated'];
const LAST_DAY = '9999-12-31';

function placeInMoment(dueDate: string | undefined, today: string, weekEnd: string): TodoMoment {
  if (dueDate === undefined) return 'undated';
  if (dueDate <= today) return 'today';
  return dueDate <= weekEnd ? 'week' : 'later';
}

export function selectTodoMoment(dueDate: string | undefined, today: string): TodoMoment {
  return placeInMoment(dueDate, today, selectWeekEnd(today));
}

export function compareByDueDate(left: MomentTodo, right: MomentTodo): number {
  return (left.dueDate ?? LAST_DAY).localeCompare(right.dueDate ?? LAST_DAY);
}

export function isShownOnDay(todo: MomentTodo, today: string): boolean {
  return !todo.done || todo.doneOn === today;
}

// @FollowsBlueprint core-view-projection
export function groupTodosByMoment<Todo extends MomentTodo>(
  todos: readonly Todo[],
  today: string,
): MomentGroup<Todo>[] {
  const weekEnd = selectWeekEnd(today);
  const shownTodos = todos.filter((todo) => isShownOnDay(todo, today)).toSorted(compareByDueDate);
  return MOMENTS.map((moment) => {
    const momentTodos = shownTodos.filter(
      (todo) => placeInMoment(todo.dueDate, today, weekEnd) === moment,
    );
    return {
      moment,
      todos: momentTodos,
      openCount: momentTodos.filter((todo) => !todo.done).length,
    };
  }).filter((group) => group.todos.length > 0);
}
