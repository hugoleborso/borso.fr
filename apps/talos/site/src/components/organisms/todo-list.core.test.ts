import { describe, expect, it } from 'vitest';
import {
  describeDue,
  mergeTodoLists,
  projectTodoRowDetails,
  selectDueIcon,
  selectDueStatus,
  selectDueTone,
  selectTitleNeighbour,
} from './todo-list.core';

const TODAY = '2026-10-05';
const TOMORROW = '2026-10-06';

function translate(key: string, date: string): string {
  return `t:${key}:${date}`;
}

function formatDay(isoDay: string): string {
  return `day:${isoDay}`;
}

describe('selectDueStatus', () => {
  it('settles a done todo whatever its date', () => {
    expect(selectDueStatus({ done: true, dueDate: '2020-01-01' }, TODAY, TOMORROW)).toBe('settled');
  });

  it('answers none for an undated todo', () => {
    expect(selectDueStatus({ done: false }, TODAY, TOMORROW)).toBe('none');
  });

  it('flags a todo due yesterday as overdue', () => {
    expect(selectDueStatus({ done: false, dueDate: '2026-10-04' }, TODAY, TOMORROW)).toBe(
      'overdue',
    );
  });

  it('recognises today and tomorrow', () => {
    expect(selectDueStatus({ done: false, dueDate: TODAY }, TODAY, TOMORROW)).toBe('today');
    expect(selectDueStatus({ done: false, dueDate: TOMORROW }, TODAY, TOMORROW)).toBe('tomorrow');
  });

  it('answers upcoming beyond tomorrow', () => {
    expect(selectDueStatus({ done: false, dueDate: '2026-10-09' }, TODAY, TOMORROW)).toBe(
      'upcoming',
    );
  });
});

describe('the due presentation', () => {
  it('marks the urgent statuses with a clock and the others with a calendar', () => {
    expect(selectDueIcon('overdue')).toBe('clock');
    expect(selectDueIcon('today')).toBe('clock');
    expect(selectDueIcon('tomorrow')).toBe('calendar');
    expect(selectDueIcon('upcoming')).toBe('calendar');
    expect(selectDueIcon('none')).toBe('calendar');
    expect(selectDueIcon('settled')).toBe('calendar');
  });

  it('paints an overdue todo in danger and today in warning', () => {
    expect(selectDueTone('overdue')).toBe('danger');
    expect(selectDueTone('today')).toBe('warning');
    expect(selectDueTone('upcoming')).toBe('neutral');
    expect(selectDueTone('none')).toBe('neutral');
    expect(selectDueTone('tomorrow')).toBe('neutral');
    expect(selectDueTone('settled')).toBe('neutral');
  });

  it('names overdue, today and tomorrow and writes the bare date otherwise', () => {
    expect(describeDue(TODAY, 'today', translate, formatDay)).toBe(`t:todo.due.today:day:${TODAY}`);
    expect(describeDue(TOMORROW, 'tomorrow', translate, formatDay)).toBe(
      `t:todo.due.tomorrow:day:${TOMORROW}`,
    );
    expect(describeDue('2026-10-01', 'overdue', translate, formatDay)).toBe(
      't:todo.due.overdue:day:2026-10-01',
    );
    expect(describeDue('2026-10-09', 'upcoming', translate, formatDay)).toBe('day:2026-10-09');
  });

  it('describes nothing for an undated todo', () => {
    expect(describeDue(undefined, 'none', translate, formatDay)).toBeNull();
  });
});

describe('mergeTodoLists', () => {
  it('lists the personal todos then the work ones, each marked with its list', () => {
    expect(mergeTodoLists([{ id: 'perso' }], [{ id: 'taff' }, { id: 'perso' }])).toStrictEqual([
      { id: 'perso', list: 'main' },
      { id: 'taff', list: 'work' },
      { id: 'perso', list: 'work' },
    ]);
  });
});

describe('projectTodoRowDetails', () => {
  const step = { link: 'https://example.com/a', recap: null };

  it('tags a work todo and a ready one, work first', () => {
    expect(projectTodoRowDetails({ list: 'work', ready: step }, 'none', false).tags).toStrictEqual([
      'work',
      'ready',
    ]);
    expect(projectTodoRowDetails({ list: 'main' }, 'none', false).tags).toStrictEqual([]);
  });

  it('writes the overdue line or the coming day on a detailed row, nothing for today or a done todo', () => {
    const overdue = projectTodoRowDetails({ list: 'main', dueDate: '2026-12-01' }, 'overdue', true);
    expect([overdue.overdueDay, overdue.chipDay]).toStrictEqual(['2026-12-01', null]);
    const coming = projectTodoRowDetails({ list: 'main', dueDate: '2026-12-20' }, 'upcoming', true);
    expect([coming.overdueDay, coming.chipDay]).toStrictEqual([null, '2026-12-20']);
    const tomorrow = projectTodoRowDetails(
      { list: 'main', dueDate: '2026-12-10' },
      'tomorrow',
      true,
    );
    expect(tomorrow.chipDay).toBe('2026-12-10');
    for (const status of ['today', 'none', 'settled'] as const) {
      const details = projectTodoRowDetails({ list: 'main', dueDate: '2026-12-09' }, status, true);
      expect([details.overdueDay, details.chipDay]).toStrictEqual([null, null]);
    }
  });

  it('writes no date and no prepared step on a row of the day screen', () => {
    const details = projectTodoRowDetails(
      { list: 'main', dueDate: '2026-12-01', ready: step },
      'overdue',
      false,
    );
    expect(details).toStrictEqual({
      tags: ['ready'],
      overdueDay: null,
      chipDay: null,
      ready: null,
    });
  });

  it('shows the prepared step on a detailed row only when there is one', () => {
    expect(projectTodoRowDetails({ list: 'main', ready: step }, 'none', true).ready).toBe(step);
    expect(projectTodoRowDetails({ list: 'main' }, 'none', true).ready).toBeNull();
  });
});

describe('selectTitleNeighbour', () => {
  it('names what shares the screen with the title, the commitment before the source', () => {
    expect(selectTitleNeighbour({ commitment: 'engagements/a', source: 's' })).toBe('commitment');
    expect(selectTitleNeighbour({ source: 's' })).toBe('source');
    expect(selectTitleNeighbour({})).toBe('none');
  });
});
