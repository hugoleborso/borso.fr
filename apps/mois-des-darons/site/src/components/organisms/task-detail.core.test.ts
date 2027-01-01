import type { Vote } from '@domain/competition.types';
import { describe, expect, it } from 'vitest';
import type { Task } from '../../lib/queries/tasks.queries';
import {
  canChangeLimit,
  canDeleteTask,
  describeTaskDetail,
  selectDeclarationStep,
  selectDoneLabelKey,
  selectVoteSection,
} from './task-detail.core';

const ADMIN = {
  memberId: 'm1',
  isAdmin: true,
  phase: 'running',
  now: new Date('2027-01-17T12:00:00.000Z'),
} as const;
const MEMBER = { ...ADMIN, isAdmin: false } as const;
const OWN_VOTE: Vote = { kind: 'points', points: 30 };

const TASK_FACTS = {
  id: 'task',
  title: 'Trier ses papiers',
  detail: null,
  limit: 'once',
  proposedBy: { memberId: 'm2', pseudo: 'Barbecue' },
  submittedAt: '2027-01-16T12:00:00.000Z',
} as const;

function buildOpenTask(
  ownVote: Vote | null,
  closesAt: string | null = '2027-01-18T00:00:00.000Z',
): Task {
  return {
    ...TASK_FACTS,
    status: { kind: 'voting', closesAt },
    ownVote,
  };
}

const ADOPTED: Task = {
  ...TASK_FACTS,
  status: { kind: 'adopted', points: 30 },
  votes: [{ adminId: 'a', adminPseudo: 'Moustache', vote: OWN_VOTE }],
};
const DISCARDED: Task = {
  ...TASK_FACTS,
  status: { kind: 'discarded', reason: 'no-points-vote' },
  votes: [],
};

// @FollowsBlueprint test-pure-unit
describe('selectVoteSection', () => {
  it('asks an admin for their vote, and keeps it changeable', () => {
    expect(selectVoteSection(buildOpenTask(null), ADMIN)).toEqual({
      kind: 'own',
      ownVote: null,
      canVote: true,
    });
    expect(selectVoteSection(buildOpenTask(OWN_VOTE), ADMIN)).toEqual({
      kind: 'own',
      ownVote: OWN_VOTE,
      canVote: true,
    });
  });

  it('asks an admin for the first points of a vote without a closing time', () => {
    expect(selectVoteSection(buildOpenTask(null, null), ADMIN)).toEqual({
      kind: 'own',
      ownVote: null,
      canVote: true,
    });
  });

  it('shows a member nothing of an open vote', () => {
    expect(selectVoteSection(buildOpenTask(null), MEMBER)).toEqual({ kind: 'none' });
  });

  it.each([
    ['a former admin', MEMBER],
    ['the end of the month', { ...ADMIN, phase: 'over' }],
    ['a vote whose time is up', { ...ADMIN, now: new Date('2027-01-18T00:00:00.000Z') }],
  ] as const)('leaves the own vote to read after %s', (_case, reader) => {
    expect(selectVoteSection(buildOpenTask(OWN_VOTE), reader)).toEqual({
      kind: 'own',
      ownVote: OWN_VOTE,
      canVote: false,
    });
  });

  it('reveals who voted what once closed, and nothing when nobody voted', () => {
    expect(selectVoteSection(ADOPTED, MEMBER)).toMatchObject({ kind: 'revealed' });
    expect(selectVoteSection(DISCARDED, MEMBER)).toEqual({ kind: 'none' });
  });
});

describe('canChangeLimit', () => {
  it('is for an admin, before the end, on a task somebody can still do', () => {
    expect(canChangeLimit(ADOPTED, ADMIN)).toBe(true);
    expect(canChangeLimit(buildOpenTask(null), ADMIN)).toBe(true);
    expect(canChangeLimit(ADOPTED, MEMBER)).toBe(false);
    expect(canChangeLimit(ADOPTED, { ...ADMIN, phase: 'over' })).toBe(false);
    expect(canChangeLimit(DISCARDED, ADMIN)).toBe(false);
  });
});

describe('selectDeclarationStep', () => {
  it.each([
    [ADOPTED, false, 'running', 'declare'],
    [ADOPTED, true, 'running', 'done'],
    [ADOPTED, false, 'before', 'none'],
    [ADOPTED, false, 'over', 'none'],
    [DISCARDED, false, 'running', 'none'],
  ] as const)('case %#', (task, isDone, phase, step) => {
    expect(selectDeclarationStep(task, isDone, phase)).toBe(step);
  });
});

describe('selectDoneLabelKey', () => {
  it('says for how long the task is done', () => {
    expect(selectDoneLabelKey('once')).toBe('tasks.done.once');
    expect(selectDoneLabelKey('daily')).toBe('tasks.done.daily');
    expect(selectDoneLabelKey('weekly')).toBe('tasks.done.weekly');
    expect(selectDoneLabelKey('unlimited')).toBe('tasks.done.once');
  });
});

describe('canDeleteTask', () => {
  const AUTHOR = { ...MEMBER, memberId: 'm2' } as const;

  it('lets the author, admin or not, delete a task at the vote, started or not', () => {
    expect(canDeleteTask(buildOpenTask(null), AUTHOR)).toBe(true);
    expect(canDeleteTask(buildOpenTask(OWN_VOTE, null), { ...AUTHOR, isAdmin: true })).toBe(true);
  });

  it.each([
    ['somebody else', buildOpenTask(null), MEMBER],
    ['an admin who did not propose it', buildOpenTask(null), ADMIN],
    ['an adopted task', ADOPTED, AUTHOR],
    ['a discarded task', DISCARDED, AUTHOR],
    ['the end of the month', buildOpenTask(null), { ...AUTHOR, phase: 'over' }],
    [
      'a vote whose time is up',
      buildOpenTask(null),
      { ...AUTHOR, now: new Date('2027-01-18T00:00:00.000Z') },
    ],
  ] as const)('refuses %s', (_case, task, reader) => {
    expect(canDeleteTask(task, reader)).toBe(false);
  });
});

describe('describeTaskDetail', () => {
  const OPENED = { isDone: false, isChangingLimit: false };
  const AUTHOR = { ...ADMIN, memberId: 'm2' } as const;

  it('shows an admin the limit to change, closed until they open it', () => {
    expect(describeTaskDetail(ADOPTED, ADMIN, OPENED)).toMatchObject({
      isLimitOpen: true,
      isLimitPanelShown: false,
      voteSection: { kind: 'revealed' },
      declarationStep: 'declare',
    });
    const changing = { isDone: true, isChangingLimit: true };
    expect(describeTaskDetail(ADOPTED, ADMIN, changing)).toMatchObject({
      isLimitPanelShown: true,
      declarationStep: 'done',
    });
    expect(describeTaskDetail(ADOPTED, MEMBER, changing).isLimitPanelShown).toBe(false);
  });

  it('takes the deletion away while the limit is being changed', () => {
    const task = buildOpenTask(null);
    expect(describeTaskDetail(task, AUTHOR, OPENED).canDelete).toBe(true);
    expect(describeTaskDetail(task, AUTHOR, { ...OPENED, isChangingLimit: true }).canDelete).toBe(
      false,
    );
    expect(describeTaskDetail(task, ADMIN, OPENED).canDelete).toBe(false);
  });
});
