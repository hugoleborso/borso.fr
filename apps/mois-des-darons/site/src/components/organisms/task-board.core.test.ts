import type { TaskLimit } from '@domain/competition.types';
import { describe, expect, it } from 'vitest';
import type { Success } from '../../lib/queries/successes.queries';
import type { Task } from '../../lib/queries/tasks.queries';
import {
  canProposeFrom,
  composeTaskBoardViewName,
  selectDoneTaskIds,
  parseTaskBoardView,
  selectTasksOfView,
  selectTaskViewLabelKeys,
  TASK_BOARD_VIEWS,
} from './task-board.core';

const NOW = new Date('2027-01-17T12:00:00.000Z');

const TASK_FACTS = {
  title: 'Trier ses papiers',
  detail: null,
  proposedBy: { memberId: 'm2', pseudo: 'Barbecue' },
  submittedAt: '2027-01-16T12:00:00.000Z',
} as const;
const VOTING: Task = {
  ...TASK_FACTS,
  id: 'voting',
  limit: 'once',
  status: { kind: 'voting', closesAt: '2027-01-17T13:00:00.000Z' },
  ownVote: null,
};
const DISCARDED: Task = {
  ...TASK_FACTS,
  id: 'discarded',
  limit: 'once',
  status: { kind: 'discarded', reason: 'refused' },
  votes: [],
};

function buildAdoptedTask(id: string, limit: TaskLimit = 'once'): Task {
  return { ...TASK_FACTS, id, limit, status: { kind: 'adopted', points: 25 }, votes: [] };
}

function buildSuccess(taskId: string, change: Partial<Success> = {}): Success {
  return {
    id: `success-${taskId}`,
    task: { id: taskId, title: taskId },
    declaredBy: { memberId: 'me', pseudo: 'Pantoufle', photoVersion: null },
    declaredAt: '2027-01-17T08:00:00.000Z',
    points: 25,
    proof: 'none',
    isProofAdminsOnly: false,
    isRefused: false,
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('parseTaskBoardView', () => {
  it.each(TASK_BOARD_VIEWS)('reads back the address of %s', (view) => {
    expect(parseTaskBoardView(composeTaskBoardViewName(view))).toBe(view);
  });

  it('opens the vote the admin alert links to', () => {
    expect(parseTaskBoardView('au-vote')).toBe('voting');
  });

  it('opens the tasks to do for an unknown view', () => {
    expect(parseTaskBoardView('jours')).toBe('to-do');
  });
});

describe('selectTasksOfView', () => {
  it('puts each task in the list of its status', () => {
    const tasks = [buildAdoptedTask('a'), VOTING, DISCARDED];
    expect(TASK_BOARD_VIEWS.map((view) => selectTasksOfView(tasks, view))).toEqual(
      tasks.map((task) => [task]),
    );
  });

  it('puts the tasks the reader voted on after the ones that wait for their vote', () => {
    const refused: Task = { ...VOTING, id: 'refused', ownVote: { kind: 'refusal' } };
    const waiting: Task = { ...VOTING, id: 'waiting' };
    const valued: Task = { ...VOTING, id: 'valued', ownVote: { kind: 'points', points: 5 } };
    const alsoWaiting: Task = { ...VOTING, id: 'also-waiting' };
    const listed = selectTasksOfView([refused, waiting, valued, alsoWaiting], 'voting');
    expect(listed.map(({ id }) => id)).toEqual(['waiting', 'also-waiting', 'refused', 'valued']);
  });
});

describe('selectTaskViewLabelKeys', () => {
  it('names a list and its empty state', () => {
    expect(selectTaskViewLabelKeys('voting')).toEqual({
      title: 'tasks.voting',
      empty: 'tasks.empty.voting',
    });
  });
});

describe('canProposeFrom', () => {
  it.each([
    ['to-do', 'before', true],
    ['voting', 'running', true],
    ['discarded', 'running', false],
    ['to-do', 'over', false],
  ] as const)('from %s, %s the month: %s', (view, phase, isOffered) => {
    expect(canProposeFrom(view, phase)).toBe(isOffered);
  });
});

describe('selectDoneTaskIds', () => {
  const reading = { memberId: 'me', phase: 'running', now: NOW } as const;

  it('holds the tasks whose limit the member has used up for now', () => {
    const tasks = [
      buildAdoptedTask('once'),
      buildAdoptedTask('daily', 'daily'),
      buildAdoptedTask('done-today', 'daily'),
      buildAdoptedTask('unlimited', 'unlimited'),
      buildAdoptedTask('untouched'),
    ];
    const successes = [
      buildSuccess('once', { declaredAt: '2027-01-02T08:00:00.000Z' }),
      buildSuccess('daily', { declaredAt: '2027-01-16T08:00:00.000Z' }),
      buildSuccess('done-today'),
      buildSuccess('unlimited'),
    ];
    expect([...selectDoneTaskIds(tasks, successes, reading)]).toEqual(['once', 'done-today']);
  });

  it('leaves out the success of somebody else, and one an admin refused', () => {
    const tasks = [buildAdoptedTask('a'), buildAdoptedTask('b')];
    const successes = [
      buildSuccess('a', {
        declaredBy: { memberId: 'other', pseudo: 'Moustache', photoVersion: null },
      }),
      buildSuccess('b', { isRefused: true }),
    ];
    expect(selectDoneTaskIds(tasks, successes, reading).size).toBe(0);
  });

  it('is empty once the month is over, when points say more', () => {
    const tasks = [buildAdoptedTask('a')];
    expect(selectDoneTaskIds(tasks, [buildSuccess('a')], { ...reading, phase: 'over' }).size).toBe(
      0,
    );
  });
});
