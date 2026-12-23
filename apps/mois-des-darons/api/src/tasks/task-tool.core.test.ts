import { describe, expect, it } from 'vitest';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import type { SuccessView } from '../successes/success-view.core';
import {
  confirmProposal,
  pickTaskId,
  projectTaskForTool,
  projectTasksForTool,
} from './task-tool.core';
import type { ClosedTaskView, OpenTaskView } from './task-view.core';

const READING = { viewerId: 'member-1', now: new Date('2027-01-12T10:00:00+01:00') };
const FACTS = {
  id: 'task-1',
  title: 'Trier le garage',
  detail: null,
  limit: 'daily',
  proposedBy: { memberId: 'member-2', pseudo: 'Tonton Bricole' },
  submittedAt: '2026-12-28T09:00:00.000Z',
} as const;
const OPEN: OpenTaskView = {
  ...FACTS,
  status: { kind: 'voting', closesAt: '2026-12-29T09:00:00.000Z' },
  ownVote: null,
};
const ADOPTED: ClosedTaskView = {
  ...FACTS,
  status: { kind: 'adopted', points: 37 },
  votes: [
    { adminId: 'admin-1', adminPseudo: 'Mamie Gâteau', vote: { kind: 'points', points: 37 } },
    { adminId: 'admin-2', adminPseudo: 'Cousin Tournevis', vote: { kind: 'refusal' } },
  ],
};
const DISCARDED: ClosedTaskView = {
  ...FACTS,
  status: { kind: 'discarded', reason: 'no-points-vote' },
  votes: [],
};

function buildSuccess(overrides: Partial<SuccessView> = {}): SuccessView {
  return {
    id: 'success-1',
    task: { id: 'task-1', title: 'Trier le garage' },
    declaredBy: { memberId: 'member-1', pseudo: 'Papa Poule', photoVersion: null },
    declaredAt: '2027-01-12T07:00:00.000Z',
    points: 37,
    proof: 'none',
    isProofAdminsOnly: false,
    isRefused: false,
    ...overrides,
  };
}

function projectAfter(success: SuccessView): unknown {
  const [task] = projectTasksForTool([ADOPTED], [success], undefined, READING);
  return task;
}

// @FollowsBlueprint test-pure-unit
describe('pickTaskId', () => {
  const tasks = [
    { id: 'task-1', title: 'Détartrer la bouilloire' },
    { id: 'task-2', title: 'Trier le garage' },
    { id: 'task-3', title: 'Trier le garage' },
  ];

  it.each(['task-1', 'Détartrer la bouilloire', 'detartrer la BOUILLOIRE'])(
    'finds a task by %s',
    (reference) => {
      expect(pickTaskId(tasks, reference)).toBe('task-1');
    },
  );

  it('refuses a part of a title, since a wrong guess would score the wrong task', () => {
    expect(() => pickTaskId(tasks, 'bouilloire')).toThrow(
      new CompetitionRefusalError('task-not-found'),
    );
  });

  it('refuses a title two tasks share, and still takes the identifier of one', () => {
    expect(() => pickTaskId(tasks, 'Trier le garage')).toThrow(
      new CompetitionRefusalError('task-title-ambiguous'),
    );
    expect(pickTaskId(tasks, 'task-3')).toBe('task-3');
  });
});

describe('projectTaskForTool', () => {
  it('shows of an open vote only the own vote of the reader', () => {
    const shared = {
      id: 'task-1',
      title: 'Trier le garage',
      detail: null,
      limit: 'daily',
      proposedBy: 'Tonton Bricole',
      status: OPEN.status,
    };
    expect(projectTaskForTool(OPEN)).toEqual({ ...shared, ownVote: null });
    expect(projectTaskForTool({ ...OPEN, ownVote: { kind: 'points', points: 12 } })).toEqual({
      ...shared,
      ownVote: 12,
    });
    expect(projectTaskForTool({ ...OPEN, ownVote: { kind: 'refusal' } })).toEqual({
      ...shared,
      ownVote: 'refusal',
    });
  });

  it('names each vote once closed', () => {
    expect(projectTaskForTool(ADOPTED)).toMatchObject({
      status: { kind: 'adopted', points: 37 },
      votes: { 'Mamie Gâteau': 37, 'Cousin Tournevis': 'refusal' },
    });
  });
});

describe('confirmProposal', () => {
  it('answers what was written and when its vote closes', () => {
    expect(confirmProposal(OPEN)).toEqual({
      id: 'task-1',
      title: 'Trier le garage',
      status: OPEN.status,
    });
  });
});

describe('projectTasksForTool', () => {
  it('keeps every task, or those of one status', () => {
    const tasks = [OPEN, ADOPTED, DISCARDED];
    expect(projectTasksForTool(tasks, [], undefined, READING)).toHaveLength(3);
    expect(projectTasksForTool(tasks, [], 'discarded', READING)).toMatchObject([
      { status: DISCARDED.status },
    ]);
  });

  it('gives an identifier only to tasks that share a title, since the title names the others', () => {
    const namesake = { ...DISCARDED, id: 'task-2', title: 'TRIER LE GARAGE' };
    const other = { ...DISCARDED, id: 'task-3', title: 'Trier ses papiers' };
    const views = projectTasksForTool([OPEN, namesake, other], [], undefined, READING);
    expect(views.map((view) => ('id' in view ? view.id : null))).toEqual([
      'task-1',
      'task-2',
      null,
    ]);
    expect(projectTasksForTool([OPEN, namesake], [], 'voting', READING)).toMatchObject([
      { id: 'task-1' },
    ]);
  });

  it('says nothing of the limit of a task that cannot be done', () => {
    const [open] = projectTasksForTool([OPEN], [], undefined, READING);
    expect(open).not.toHaveProperty('isDoneForNow');
  });

  it('says an adopted task is done once the member reached its limit', () => {
    expect(projectAfter(buildSuccess())).toHaveProperty('isDoneForNow', true);
  });

  it.each([
    ['of another task', { task: { id: 'task-9', title: 'x' } }],
    [
      'of another member',
      { declaredBy: { memberId: 'member-2', pseudo: 'x', photoVersion: null } },
    ],
    ['an admin refused', { isRefused: true }],
    ['of the day before', { declaredAt: '2027-01-11T07:00:00.000Z' }],
  ])('does not count a success %s', (_label, overrides) => {
    expect(projectAfter(buildSuccess(overrides))).toHaveProperty('isDoneForNow', false);
  });
});
