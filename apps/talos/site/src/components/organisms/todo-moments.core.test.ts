import { describe, expect, it } from 'vitest';
import { groupTodosByMoment, selectTodoMoment } from './todo-moments.core';

const WEDNESDAY = '2026-12-09';
const SUNDAY = '2026-12-13';

function todo(id: string, dueDate?: string, doneOn?: string) {
  return {
    id,
    done: doneOn !== undefined,
    ...(dueDate === undefined ? {} : { dueDate }),
    ...(doneOn === undefined ? {} : { doneOn }),
  };
}

function summarise(groups: ReturnType<typeof groupTodosByMoment<ReturnType<typeof todo>>>) {
  return groups.map((group) => ({
    moment: group.moment,
    ids: group.todos.map((item) => item.id),
    openCount: group.openCount,
  }));
}

// @FollowsBlueprint test-pure-unit
describe('groupTodosByMoment', () => {
  it('sorts the todos into today, this week up to Sunday, later and undated', () => {
    expect(
      summarise(
        groupTodosByMoment(
          [
            todo('sans-date'),
            todo('lundi-prochain', '2026-12-14'),
            todo('dimanche', SUNDAY),
            todo('aujourd-hui', WEDNESDAY),
            todo('jeudi', '2026-12-10'),
            todo('retard', '2026-12-02'),
          ],
          WEDNESDAY,
        ),
      ),
    ).toStrictEqual([
      { moment: 'today', ids: ['retard', 'aujourd-hui'], openCount: 2 },
      { moment: 'week', ids: ['jeudi', 'dimanche'], openCount: 2 },
      { moment: 'later', ids: ['lundi-prochain'], openCount: 1 },
      { moment: 'undated', ids: ['sans-date'], openCount: 1 },
    ]);
  });

  it('ends the week on the same day when today is a Sunday', () => {
    expect(
      summarise(groupTodosByMoment([todo('lundi', '2026-12-14')], SUNDAY)).map(
        (group) => group.moment,
      ),
    ).toStrictEqual(['later']);
  });

  it('keeps a todo done today struck in its group without counting it, and hides older ones', () => {
    expect(
      summarise(
        groupTodosByMoment(
          [
            todo('faite-hier', WEDNESDAY, '2026-12-08'),
            todo('faite', WEDNESDAY, WEDNESDAY),
            todo('ouverte', WEDNESDAY),
          ],
          WEDNESDAY,
        ),
      ),
    ).toStrictEqual([{ moment: 'today', ids: ['faite', 'ouverte'], openCount: 1 }]);
  });

  it('keeps the order of the list among todos due the same day, and among undated ones', () => {
    expect(
      summarise(
        groupTodosByMoment(
          [todo('b'), todo('second', WEDNESDAY), todo('a'), todo('premier', '2026-12-01')],
          WEDNESDAY,
        ),
      ),
    ).toStrictEqual([
      { moment: 'today', ids: ['premier', 'second'], openCount: 2 },
      { moment: 'undated', ids: ['b', 'a'], openCount: 2 },
    ]);
  });

  it('answers no group for no todo', () => {
    expect(groupTodosByMoment([], WEDNESDAY)).toStrictEqual([]);
  });
});

describe('selectTodoMoment', () => {
  it('places one due date in its moment', () => {
    expect(selectTodoMoment('2026-12-01', WEDNESDAY)).toBe('today');
    expect(selectTodoMoment(SUNDAY, WEDNESDAY)).toBe('week');
    expect(selectTodoMoment('2026-12-14', WEDNESDAY)).toBe('later');
    expect(selectTodoMoment(undefined, WEDNESDAY)).toBe('undated');
  });
});
