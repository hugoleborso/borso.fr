import { describe, expect, it } from 'vitest';
import { projectTask, readVote, type StoredTask, type StoredVote } from './task-view.core';

const SUBMITTED_AT = new Date('2026-12-28T09:00:00.000Z');
const FIRST_POINTS_AT = new Date('2026-12-28T09:30:00.000Z');
const WHILE_OPEN = new Date('2026-12-28T10:00:00.000Z');
const ONCE_CLOSED = new Date('2026-12-29T09:30:00.000Z');

const TASK: StoredTask = {
  id: 'task-1',
  title: 'Purger les radiateurs',
  detail: 'Avant les grands froids',
  limit: 'weekly',
  proposedBy: 'member-1',
  proposerPseudo: 'Papa Poule',
  submittedAt: SUBMITTED_AT,
  firstPointsAt: FIRST_POINTS_AT,
};
const FACTS = {
  id: 'task-1',
  title: 'Purger les radiateurs',
  detail: 'Avant les grands froids',
  limit: 'weekly',
  proposedBy: { memberId: 'member-1', pseudo: 'Papa Poule' },
  submittedAt: '2026-12-28T09:00:00.000Z',
};
const POINTS_VOTE: StoredVote = {
  taskId: 'task-1',
  adminId: 'admin-1',
  adminPseudo: 'Mamie Gâteau',
  kind: 'points',
  points: 37,
  castAt: FIRST_POINTS_AT,
};
const REFUSAL: StoredVote = {
  taskId: 'task-1',
  adminId: 'admin-2',
  adminPseudo: 'Tonton Bricole',
  kind: 'refusal',
  points: null,
  castAt: FIRST_POINTS_AT,
};
const VOTE_ON_ANOTHER_TASK: StoredVote = { ...POINTS_VOTE, taskId: 'task-2', points: 73 };
const VOTES = [VOTE_ON_ANOTHER_TASK, POINTS_VOTE, REFUSAL];

// @FollowsBlueprint test-pure-unit
describe('projectTask', () => {
  it('says nothing of the votes to a reader who cast none, while the vote is open', () => {
    expect(projectTask(TASK, VOTES, { viewerId: 'member-1', now: WHILE_OPEN })).toEqual({
      ...FACTS,
      status: { kind: 'voting', closesAt: '2026-12-29T09:30:00.000Z' },
      ownVote: null,
    });
  });

  it('gives an admin their own vote and no other, while the vote is open', () => {
    expect(projectTask(TASK, VOTES, { viewerId: 'admin-1', now: WHILE_OPEN })).toEqual({
      ...FACTS,
      status: { kind: 'voting', closesAt: '2026-12-29T09:30:00.000Z' },
      ownVote: { kind: 'points', points: 37 },
    });
  });

  it('gives no closing time while this task has no points, whatever the others have', () => {
    const waiting = { ...TASK, firstPointsAt: null };
    const votes = [VOTE_ON_ANOTHER_TASK, REFUSAL];
    expect(projectTask(waiting, votes, { viewerId: 'member-1', now: ONCE_CLOSED })).toEqual({
      ...FACTS,
      status: { kind: 'voting', closesAt: null },
      ownVote: null,
    });
  });

  it('names every vote of this task to everyone once the vote is closed', () => {
    expect(projectTask(TASK, VOTES, { viewerId: 'member-1', now: ONCE_CLOSED })).toEqual({
      ...FACTS,
      status: { kind: 'adopted', points: 37 },
      votes: [
        {
          adminId: 'admin-1',
          adminPseudo: 'Mamie Gâteau',
          vote: { kind: 'points', points: 37 },
        },
        { adminId: 'admin-2', adminPseudo: 'Tonton Bricole', vote: { kind: 'refusal' } },
      ],
    });
  });
});

describe('readVote', () => {
  it('refuses to guess the amount of a points vote stored without one', () => {
    expect(() => readVote({ kind: 'points', points: null })).toThrow(
      'a points vote was stored without its points',
    );
  });
});
