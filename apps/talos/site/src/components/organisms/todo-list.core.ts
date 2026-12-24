import type { TodoListName } from '@domain/todo-list.core';
import type { ParseKeys } from 'i18next';
import type { ChipTone } from '../atoms/chip.variants';

export type DueStatus = 'none' | 'overdue' | 'today' | 'tomorrow' | 'upcoming' | 'settled';

export interface SchedulableTodo {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
  readonly dueDate?: string;
  readonly doneOn?: string;
}

export function selectDueStatus(
  todo: Pick<SchedulableTodo, 'done' | 'dueDate'>,
  today: string,
  tomorrow: string,
): DueStatus {
  if (todo.done) return 'settled';
  if (todo.dueDate === undefined) return 'none';
  if (todo.dueDate < today) return 'overdue';
  if (todo.dueDate === today) return 'today';
  return todo.dueDate === tomorrow ? 'tomorrow' : 'upcoming';
}

const DUE_TONE: Readonly<Record<DueStatus, ChipTone>> = {
  none: 'neutral',
  overdue: 'danger',
  today: 'warning',
  tomorrow: 'neutral',
  upcoming: 'neutral',
  settled: 'neutral',
};

export function selectDueTone(status: DueStatus): ChipTone {
  return DUE_TONE[status];
}

export type DueIcon = 'clock' | 'calendar';

const DUE_ICON: Readonly<Record<DueStatus, DueIcon>> = {
  none: 'calendar',
  overdue: 'clock',
  today: 'clock',
  tomorrow: 'calendar',
  upcoming: 'calendar',
  settled: 'calendar',
};

export function selectDueIcon(status: DueStatus): DueIcon {
  return DUE_ICON[status];
}

const DUE_LABEL_KEY: Readonly<Partial<Record<DueStatus, ParseKeys>>> = {
  overdue: 'todo.due.overdue',
  today: 'todo.due.today',
  tomorrow: 'todo.due.tomorrow',
};

export function describeDue(
  dueDate: string | undefined,
  status: DueStatus,
  translate: (key: ParseKeys, date: string) => string,
  formatDay: (isoDay: string) => string,
): string | null {
  if (dueDate === undefined) return null;
  const labelKey = DUE_LABEL_KEY[status];
  const day = formatDay(dueDate);
  return labelKey === undefined ? day : translate(labelKey, day);
}

export type ListedTodo<Todo> = Todo & { readonly list: TodoListName };

// @FollowsBlueprint core-view-projection
export function mergeTodoLists<Todo>(
  mainTodos: readonly Todo[],
  workTodos: readonly Todo[],
): ListedTodo<Todo>[] {
  return [
    ...mainTodos.map((todo) => ({ ...todo, list: 'main' as const })),
    ...workTodos.map((todo) => ({ ...todo, list: 'work' as const })),
  ];
}

export type DueDisplay = 'chip' | 'overdue-line' | 'none';

const DETAILED_DUE_DISPLAY: Readonly<Record<DueStatus, DueDisplay>> = {
  overdue: 'overdue-line',
  today: 'none',
  tomorrow: 'chip',
  upcoming: 'chip',
  none: 'none',
  settled: 'none',
};

export type TodoTag = 'work' | 'ready';

export interface TaggableTodo<Step> {
  readonly list: TodoListName;
  readonly dueDate?: string;
  readonly ready?: Step;
}

export interface TodoRowDetails<Step> {
  readonly tags: readonly TodoTag[];
  readonly overdueDay: string | null;
  readonly chipDay: string | null;
  readonly ready: Step | null;
}

export function projectTodoRowDetails<Step>(
  todo: TaggableTodo<Step>,
  status: DueStatus,
  isDetailed: boolean,
): TodoRowDetails<Step> {
  const dueDisplay = isDetailed ? DETAILED_DUE_DISPLAY[status] : null;
  const dueDate = todo.dueDate ?? null;
  return {
    tags: [
      ...(todo.list === 'work' ? (['work'] as const) : []),
      ...(todo.ready === undefined ? [] : (['ready'] as const)),
    ],
    overdueDay: dueDisplay === 'overdue-line' ? dueDate : null,
    chipDay: dueDisplay === 'chip' ? dueDate : null,
    ready: isDetailed ? (todo.ready ?? null) : null,
  };
}

type TitleNeighbour = 'commitment' | 'source' | 'none';

export function selectTitleNeighbour(todo: {
  readonly commitment?: string;
  readonly source?: string;
}): TitleNeighbour {
  if (todo.commitment !== undefined) return 'commitment';
  return todo.source === undefined ? 'none' : 'source';
}
