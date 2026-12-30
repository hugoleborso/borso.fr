import { describe, expect, it } from 'vitest';
import { groupTodosByTopic, isReadAtOneGlance, selectAwaitedCommitments } from './todo-topics.core';

const TODAY = '2026-12-09';
const ATLAS = {
  page: 'second-brain/projets/revue-atlas',
  commitmentPaths: ['engagements/chiffres-atlas', 'engagements/clos'],
};
const SERRE = { page: 'second-brain/projets/serre', commitmentPaths: [] };
const CHIFFRES = { path: 'engagements/chiffres-atlas' };
const CONTRAT = { path: 'engagements/contrat' };

function todo(id: string, topic?: string, dueDate?: string, doneOn?: string) {
  return {
    id,
    done: doneOn !== undefined,
    ...(topic === undefined ? {} : { topic }),
    ...(dueDate === undefined ? {} : { dueDate }),
    ...(doneOn === undefined ? {} : { doneOn }),
  };
}

function summarise(
  groups: ReturnType<
    typeof groupTodosByTopic<ReturnType<typeof todo>, typeof CHIFFRES, typeof ATLAS>
  >,
) {
  return groups.map((group) => ({
    isEmpty: group.isEmpty,
    topic: group.topic?.page ?? null,
    todos: group.todos.map((item) => item.id),
    awaited: group.awaited.map((commitment) => commitment.path),
  }));
}

// @FollowsBlueprint test-pure-unit
describe('groupTodosByTopic', () => {
  it('groups the todos under their topic in the order of the state, then the loose ones', () => {
    expect(
      summarise(
        groupTodosByTopic(
          [
            todo('libre'),
            todo('plus-tard', ATLAS.page, '2026-12-20'),
            todo('inconnu', 'second-brain/projets/disparu'),
            todo('bientot', ATLAS.page, '2026-12-10'),
            todo('faite-hier', ATLAS.page, TODAY, '2026-12-08'),
          ],
          [ATLAS, SERRE],
          [CONTRAT, CHIFFRES],
          TODAY,
        ),
      ),
    ).toStrictEqual([
      {
        isEmpty: false,
        topic: ATLAS.page,
        todos: ['bientot', 'plus-tard'],
        awaited: ['engagements/chiffres-atlas'],
      },
      { isEmpty: true, topic: SERRE.page, todos: [], awaited: [] },
      {
        isEmpty: false,
        topic: null,
        todos: ['libre', 'inconnu'],
        awaited: ['engagements/contrat'],
      },
    ]);
  });

  it('leaves out the loose group when every todo and commitment has a topic', () => {
    expect(
      summarise(groupTodosByTopic([todo('atlas', ATLAS.page)], [ATLAS], [CHIFFRES], TODAY)),
    ).toStrictEqual([
      {
        isEmpty: false,
        topic: ATLAS.page,
        todos: ['atlas'],
        awaited: ['engagements/chiffres-atlas'],
      },
    ]);
  });

  it('keeps the loose group alone when the topics are not sorted yet, even empty', () => {
    expect(summarise(groupTodosByTopic([], [], [], TODAY))).toStrictEqual([
      { isEmpty: true, topic: null, todos: [], awaited: [] },
    ]);
    expect(
      summarise(groupTodosByTopic([todo('atlas', ATLAS.page)], [], [CHIFFRES], TODAY)),
    ).toStrictEqual([
      { isEmpty: false, topic: null, todos: ['atlas'], awaited: ['engagements/chiffres-atlas'] },
    ]);
  });

  it('shows the loose group for a commitment no topic names, even without loose todos', () => {
    expect(summarise(groupTodosByTopic([], [SERRE], [CONTRAT], TODAY))).toStrictEqual([
      { isEmpty: true, topic: SERRE.page, todos: [], awaited: [] },
      { isEmpty: false, topic: null, todos: [], awaited: ['engagements/contrat'] },
    ]);
  });
});

describe('selectAwaitedCommitments', () => {
  it('keeps the commitments the owner waits for', () => {
    const awaited = { path: 'a', direction: 'awaited' };
    expect(
      selectAwaitedCommitments([
        awaited,
        { path: 'b', direction: 'owed' },
        { path: 'c', direction: null },
      ]),
    ).toStrictEqual([awaited]);
  });
});

describe('isReadAtOneGlance', () => {
  it('sends a title past 80 letters to the reader', () => {
    expect(isReadAtOneGlance('a'.repeat(80))).toBe(true);
    expect(isReadAtOneGlance('a'.repeat(81))).toBe(false);
  });
});
