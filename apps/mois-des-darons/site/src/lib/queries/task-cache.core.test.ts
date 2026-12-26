import { describe, expect, it } from 'vitest';
import { ApiError } from '../api-failure.core';
import { isTaskGone, removeTask, selectRefreshDelay, writeTask } from './task-cache.core';
import type { Task } from './tasks.queries';

const CLOSES_AT = '2027-01-18T12:00:00.000Z';

const TASK_FACTS = {
  title: 'Trier ses papiers',
  detail: null,
  limit: 'once',
  proposedBy: { memberId: 'm2', pseudo: 'Barbecue' },
  submittedAt: '2027-01-17T12:00:00.000Z',
} as const;
const VOTING: Task = {
  ...TASK_FACTS,
  id: 'voting',
  status: { kind: 'voting', closesAt: CLOSES_AT },
  ownVote: null,
};
const WAITING: Task = { ...VOTING, status: { kind: 'voting', closesAt: null } };
const ADOPTED: Task = {
  ...TASK_FACTS,
  id: 'adopted',
  status: { kind: 'adopted', points: 10 },
  votes: [],
};

// @FollowsBlueprint test-pure-unit
describe('writeTask', () => {
  it('puts a new task first', () => {
    expect(writeTask({ tasks: [ADOPTED] }, VOTING)).toEqual({ tasks: [VOTING, ADOPTED] });
  });

  it('replaces a known task where it stands', () => {
    const weekly: Task = { ...ADOPTED, limit: 'weekly' };
    expect(writeTask({ tasks: [VOTING, ADOPTED] }, weekly)).toEqual({ tasks: [VOTING, weekly] });
  });

  it('writes nothing when no list was read yet', () => {
    expect(writeTask(undefined, ADOPTED)).toBeUndefined();
  });
});

describe('removeTask', () => {
  it('takes one task out and keeps the others', () => {
    expect(removeTask({ tasks: [VOTING, ADOPTED] }, VOTING.id)).toEqual({ tasks: [ADOPTED] });
  });

  it('writes nothing when no list was read yet', () => {
    expect(removeTask(undefined, VOTING.id)).toBeUndefined();
  });
});

describe('isTaskGone', () => {
  it('knows a task that no longer exists from any other failure', () => {
    expect(isTaskGone(new ApiError(404, 'task-not-found'))).toBe(true);
    expect(isTaskGone(new ApiError(404, 'unexpected-failure'))).toBe(false);
    expect(isTaskGone(new TypeError('offline'))).toBe(false);
  });
});

describe('selectRefreshDelay', () => {
  it('reads the tasks again from the instant a vote should have closed', () => {
    expect(selectRefreshDelay([ADOPTED, VOTING], new Date(CLOSES_AT))).toBe(5_000);
  });

  it('reads them again for an overdue vote beside one without points', () => {
    expect(selectRefreshDelay([WAITING, VOTING], new Date(CLOSES_AT))).toBe(5_000);
  });

  it.each([
    ['an open vote', [VOTING], new Date('2027-01-18T11:59:59.999Z')],
    ['a vote without points', [WAITING], new Date(CLOSES_AT)],
    ['an adopted task', [ADOPTED], new Date(CLOSES_AT)],
    ['no clock', [VOTING], null],
  ])('leaves the list alone with %s', (_case, tasks, now) => {
    expect(selectRefreshDelay(tasks, now)).toBe(false);
  });
});
