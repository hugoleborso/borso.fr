import { describe, expect, it } from 'vitest';
import {
  findOpenedSuccess,
  groupByDay,
  selectEmptyLook,
  selectLeadId,
  selectSuccessActions,
} from './feed-board.core';

const SUCCESS = {
  id: 's1',
  task: { id: 'run' },
  declaredBy: { memberId: 'author' },
  declaredAt: '2027-01-17T10:00:00.000Z',
  proof: 'none',
  isRefused: false,
} as const;
const REFUSED = { ...SUCCESS, isRefused: true } as const;
const OPEN_RUN = { id: 'run', title: 'Aller courir', points: 20, isDone: false };
const ADMIN = { memberId: 'admin', isAdmin: true, phase: 'running', choices: [OPEN_RUN] } as const;
const AUTHOR = { ...ADMIN, memberId: 'author', isAdmin: false } as const;

// @FollowsBlueprint test-pure-unit
describe('groupByDay', () => {
  it('keeps the newest first, and cuts the days at midnight in Paris', () => {
    const late = { id: 'late', declaredAt: '2027-01-16T23:30:00.000Z' };
    const evening = { id: 'evening', declaredAt: '2027-01-16T22:30:00.000Z' };
    expect(groupByDay([SUCCESS, late, evening])).toEqual([
      { day: '2027-01-17', successes: [SUCCESS, late] },
      { day: '2027-01-16', successes: [evening] },
    ]);
  });
});

describe('selectLeadId', () => {
  const shown = { ...SUCCESS, id: 's3', proof: 'visible' } as const;

  it('leads with the newest photo that still counts', () => {
    const refusedPhoto = { ...shown, id: 's2', isRefused: true };
    expect(selectLeadId([SUCCESS, refusedPhoto, shown, { ...shown, id: 's4' }])).toBe('s3');
  });

  it('leads with nothing in a feed with no photo, or too short to sit beside one', () => {
    expect(selectLeadId([SUCCESS, SUCCESS, SUCCESS])).toBeNull();
    expect(selectLeadId([SUCCESS, shown])).toBeNull();
    expect(selectLeadId([SUCCESS, SUCCESS, shown])).toBe('s3');
  });
});

describe('selectSuccessActions', () => {
  it('lets an admin refuse a success once, until the end of the month', () => {
    expect(selectSuccessActions(SUCCESS, ADMIN).canRefuse).toBe(true);
    expect(selectSuccessActions(REFUSED, ADMIN).canRefuse).toBe(false);
    expect(selectSuccessActions(SUCCESS, { ...ADMIN, phase: 'over' }).canRefuse).toBe(false);
    expect(selectSuccessActions(SUCCESS, AUTHOR).canRefuse).toBe(false);
  });

  it('lets the author of a refused success declare it again', () => {
    expect(selectSuccessActions(REFUSED, AUTHOR).canDeclareAgain).toBe(true);
    expect(selectSuccessActions(SUCCESS, AUTHOR).canDeclareAgain).toBe(false);
    expect(selectSuccessActions(REFUSED, ADMIN).canDeclareAgain).toBe(false);
  });

  it('finds the task among the others still open', () => {
    const reader = { ...AUTHOR, choices: [{ ...OPEN_RUN, id: 'dentist' }, OPEN_RUN] };
    expect(selectSuccessActions(REFUSED, reader).canDeclareAgain).toBe(true);
  });

  it('offers no new declaration once it is made, or once the month is over', () => {
    const again = { ...AUTHOR, choices: [{ ...OPEN_RUN, isDone: true }] };
    expect(selectSuccessActions(REFUSED, again).canDeclareAgain).toBe(false);
    const other = { ...AUTHOR, choices: [{ ...OPEN_RUN, id: 'dentist' }] };
    expect(selectSuccessActions(REFUSED, other).canDeclareAgain).toBe(false);
    expect(selectSuccessActions(REFUSED, { ...AUTHOR, phase: 'over' }).canDeclareAgain).toBe(false);
  });
});

describe('findOpenedSuccess', () => {
  it('opens a photo for whoever may see it', () => {
    const shown = { ...SUCCESS, proof: 'visible' } as const;
    expect(findOpenedSuccess([shown], 's1', AUTHOR)).toBe(shown);
  });

  it('opens a success with no photo only for an admin who can refuse it', () => {
    expect(findOpenedSuccess([SUCCESS], 's1', ADMIN)).toBe(SUCCESS);
    expect(findOpenedSuccess([SUCCESS], 's1', AUTHOR)).toBeNull();
    expect(findOpenedSuccess([REFUSED], 's1', ADMIN)).toBeNull();
  });

  it('opens nothing when the address names no known success', () => {
    expect(findOpenedSuccess([SUCCESS], null, ADMIN)).toBeNull();
    expect(findOpenedSuccess([SUCCESS], 's9', ADMIN)).toBeNull();
  });
});

describe('selectEmptyLook', () => {
  it('offers the next action of each phase', () => {
    expect(selectEmptyLook('before')).toEqual({ title: 'feed.empty-before', next: 'tasks' });
    expect(selectEmptyLook('running')).toEqual({ title: 'feed.empty-running', next: 'declare' });
    expect(selectEmptyLook('over')).toEqual({ title: 'feed.empty-over', next: null });
  });
});
