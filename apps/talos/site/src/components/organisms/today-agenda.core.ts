import type { DueStatus } from './todo-list.core';

export type AgendaMeanderLane = 'inner' | 'outer';
export type AgendaMeanderTone = 'now' | 'ahead';
export type AgendaMeanderStretch = 'only' | 'first' | 'middle' | 'last';
export type AgendaStationEmphasis = 'none' | 'today' | 'overdue';
export type TodoMoment = 'today' | 'week' | 'later' | 'undated';

const LANES_IN_A_TURN = 2;

const MOMENT_TONE: Readonly<Record<TodoMoment, AgendaMeanderTone>> = {
  today: 'now',
  week: 'ahead',
  later: 'ahead',
  undated: 'ahead',
};

const STATUS_EMPHASIS: Readonly<Record<DueStatus, AgendaStationEmphasis>> = {
  overdue: 'overdue',
  today: 'today',
  tomorrow: 'none',
  upcoming: 'none',
  none: 'none',
  settled: 'none',
};

// @FollowsBlueprint core-decision
export function selectMeanderLane(rowPosition: number): AgendaMeanderLane {
  return rowPosition % LANES_IN_A_TURN === 0 ? 'inner' : 'outer';
}

export function selectMeanderStretch(rowPosition: number, rowCount: number): AgendaMeanderStretch {
  const isFirst = rowPosition === 0;
  const isLast = rowPosition === rowCount - 1;
  if (isFirst) return isLast ? 'only' : 'first';
  return isLast ? 'last' : 'middle';
}

export function selectMomentTone(moment: TodoMoment): AgendaMeanderTone {
  return MOMENT_TONE[moment];
}

export function selectTodoEmphasis(status: DueStatus): AgendaStationEmphasis {
  return STATUS_EMPHASIS[status];
}
