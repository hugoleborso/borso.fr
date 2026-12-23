import { describe, expect, it } from 'vitest';
import type { ClosedTaskView, OpenTaskView } from '../tasks/task-view.core';
import { projectSuccesses, type StoredSuccess } from './success-view.core';

const STRANGER = { viewerId: 'member-2', isViewerAdmin: false };
const AUTHOR = { viewerId: 'member-1', isViewerAdmin: false };
const ADMIN = { viewerId: 'admin-1', isViewerAdmin: true };
const PORTRAIT_VERSION = '0b0e7c1e-3d5a-4c43-9a37-6c1f5f3f2a10';
const REASON = 'La photo montre un autre évier';

const TASK_FACTS = {
  id: 'task-1',
  title: 'Déboucher l’évier',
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
const OTHER_ADOPTED: ClosedTaskView = {
  ...ADOPTED,
  id: 'task-2',
  title: 'Trier le garage',
  status: { kind: 'adopted', points: 12 },
};
const OPEN: OpenTaskView = {
  ...TASK_FACTS,
  status: { kind: 'voting', closesAt: '2026-12-29T09:00:00.000Z' },
  ownVote: null,
};

const VALID: StoredSuccess = {
  id: 'success-1',
  taskId: 'task-1',
  memberId: 'member-1',
  memberPseudo: 'Papa Poule',
  memberPhotoKey: `portraits/member-1/${PORTRAIT_VERSION}.jpg`,
  declaredAt: new Date('2027-01-12T08:00:00.000Z'),
  proofKey: 'proofs/member-1/one.jpg',
  isProofAdminsOnly: true,
  refusalReason: null,
};
const REFUSED: StoredSuccess = { ...VALID, refusalReason: REASON };
const VALID_VIEW = {
  id: 'success-1',
  task: { id: 'task-1', title: 'Déboucher l’évier' },
  declaredBy: { memberId: 'member-1', pseudo: 'Papa Poule', photoVersion: PORTRAIT_VERSION },
  declaredAt: '2027-01-12T08:00:00.000Z',
  points: 37,
  proof: 'admins-only',
  isProofAdminsOnly: true,
  isRefused: false,
};

// @FollowsBlueprint test-pure-unit
describe('projectSuccesses', () => {
  it('gives each success the title and the points of its own task, and no photo key', () => {
    const successes = [VALID, { ...VALID, id: 'success-2', taskId: 'task-2' }];
    expect(projectSuccesses(successes, [OTHER_ADOPTED, ADOPTED], STRANGER)).toStrictEqual([
      VALID_VIEW,
      {
        ...VALID_VIEW,
        id: 'success-2',
        task: { id: 'task-2', title: 'Trier le garage' },
        points: 12,
      },
    ]);
  });

  it('tells a stranger that a success is refused and not why', () => {
    expect(projectSuccesses([REFUSED], [ADOPTED], STRANGER)).toStrictEqual([
      { ...VALID_VIEW, isRefused: true },
    ]);
  });

  it.each([AUTHOR, ADMIN])('tells the author and an admin why, as to $viewerId', (viewer) => {
    expect(projectSuccesses([REFUSED], [ADOPTED], viewer)).toStrictEqual([
      { ...VALID_VIEW, proof: 'visible', isRefused: true, refusalReason: REASON },
    ]);
  });

  it('gives the author of a valid success no reason', () => {
    expect(projectSuccesses([VALID], [ADOPTED], AUTHOR)).toStrictEqual([
      { ...VALID_VIEW, proof: 'visible' },
    ]);
  });

  it('leaves out a success whose task has no value at the instant of the reader', () => {
    expect(projectSuccesses([VALID], [OPEN], STRANGER)).toEqual([]);
    expect(projectSuccesses([VALID], [], STRANGER)).toEqual([]);
  });
});
