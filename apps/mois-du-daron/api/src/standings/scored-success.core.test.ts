import { describe, expect, it } from 'vitest';
import type { ClosedTaskView, OpenTaskView } from '../tasks/task-view.core';
import {
  groupSuccesses,
  scoreSuccesses,
  sumPoints,
  type ValidSuccess,
} from './scored-success.core';

const PHOTO_VERSION = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';
const TASK_FACTS = {
  id: 'task-1',
  title: 'Trier le garage',
  detail: null,
  limit: 'weekly',
  proposedBy: { memberId: 'member-3', pseudo: 'Tonton Bricole' },
  submittedAt: '2026-12-28T09:00:00.000Z',
} as const;
const ADOPTED: ClosedTaskView = {
  ...TASK_FACTS,
  status: { kind: 'adopted', points: 37 },
  votes: [],
};
const OPEN: OpenTaskView = {
  ...TASK_FACTS,
  id: 'task-2',
  status: { kind: 'voting', closesAt: '2026-12-29T09:00:00.000Z' },
  ownVote: null,
};
const SUCCESS: ValidSuccess = {
  taskId: 'task-1',
  memberId: 'member-1',
  memberPseudo: 'Papa Poule',
  goalPoints: 300,
  photoKey: `portraits/member-1/${PHOTO_VERSION}.jpg`,
  declaredAt: new Date('2027-01-12T23:30:00.000Z'),
};

// @FollowsBlueprint test-pure-unit
describe('scoreSuccesses', () => {
  it('gives a success the points of its task and its Paris day, and no photo key', () => {
    expect(scoreSuccesses([SUCCESS], [OPEN, ADOPTED])).toStrictEqual([
      {
        task: { id: 'task-1', title: 'Trier le garage' },
        member: {
          id: 'member-1',
          pseudo: 'Papa Poule',
          goalPoints: 300,
          photoVersion: PHOTO_VERSION,
        },
        points: 37,
        day: '2027-01-13',
      },
    ]);
  });

  it('leaves out a success whose task has no value at the instant of the reader', () => {
    expect(scoreSuccesses([{ ...SUCCESS, taskId: 'task-2' }], [OPEN])).toEqual([]);
    expect(scoreSuccesses([SUCCESS], [])).toEqual([]);
  });
});

describe('groupSuccesses', () => {
  it('keeps together the successes that share a key', () => {
    const [first] = scoreSuccesses([SUCCESS], [ADOPTED]);
    if (first === undefined) throw new Error('the success was not scored');
    const elsewhere = { ...first, day: '2027-01-14' };
    const groups = groupSuccesses([first, elsewhere, first], (success) => success.day);
    expect(groups).toEqual([[first, first], [elsewhere]]);
    expect(groups.map(sumPoints)).toEqual([74, 37]);
  });
});
