import { describe, expect, it } from 'vitest';
import { listTaskChoices, pickOpenChoice } from './task-choice.core';

const DECLARER = { memberId: 'm1', now: new Date('2027-01-17T11:00:00.000Z') };
const DENTIST = {
  id: 'dentist',
  title: 'Aller chez le dentiste',
  limit: 'once',
  status: { kind: 'adopted', points: 40 },
} as const;
const RUN = {
  id: 'run',
  title: 'Aller courir',
  limit: 'daily',
  status: { kind: 'adopted', points: 20 },
} as const;
const OPEN_VOTE = { ...RUN, id: 'vote', status: { kind: 'voting' } } as const;

const DENTIST_DONE = {
  task: { id: 'dentist' },
  declaredBy: { memberId: 'm1' },
  declaredAt: '2027-01-03T10:00:00.000Z',
  isRefused: false,
};

// @FollowsBlueprint test-pure-unit
describe('listTaskChoices', () => {
  it('offers the adopted tasks with their points, and leaves out a vote still open', () => {
    expect(listTaskChoices([DENTIST, OPEN_VOTE, RUN], [], DECLARER)).toEqual([
      { id: 'dentist', title: 'Aller chez le dentiste', points: 40, isDone: false },
      { id: 'run', title: 'Aller courir', points: 20, isDone: false },
    ]);
  });

  it('puts a task whose limit is reached last, and marks it done', () => {
    expect(listTaskChoices([DENTIST, RUN], [DENTIST_DONE], DECLARER)).toMatchObject([
      { id: 'run', isDone: false },
      { id: 'dentist', isDone: true },
    ]);
  });

  it.each([
    ['somebody else did it', { ...DENTIST_DONE, declaredBy: { memberId: 'm2' } }],
    ['the success was refused', { ...DENTIST_DONE, isRefused: true }],
  ])('keeps a task open when %s', (_case, success) => {
    expect(listTaskChoices([DENTIST], [success], DECLARER)).toMatchObject([{ isDone: false }]);
  });

  it('counts for a task its own successes only', () => {
    const dentistToday = { ...DENTIST_DONE, declaredAt: '2027-01-17T10:00:00.000Z' };
    expect(listTaskChoices([RUN], [dentistToday], DECLARER)).toMatchObject([{ isDone: false }]);
  });

  it('opens a daily task again the next day in Paris', () => {
    const ranYesterday = {
      ...DENTIST_DONE,
      task: { id: 'run' },
      declaredAt: '2027-01-16T10:00:00.000Z',
    };
    const ranToday = { ...ranYesterday, declaredAt: '2027-01-16T23:30:00.000Z' };
    expect(listTaskChoices([RUN], [ranYesterday], DECLARER)).toMatchObject([{ isDone: false }]);
    expect(listTaskChoices([RUN], [ranToday], DECLARER)).toMatchObject([{ isDone: true }]);
  });
});

describe('pickOpenChoice', () => {
  const choices = listTaskChoices([DENTIST, RUN], [DENTIST_DONE], DECLARER);

  it('reads the task the address names', () => {
    expect(pickOpenChoice(choices, 'run')).toMatchObject({ id: 'run', points: 20 });
  });

  it('picks nothing for a task already done, unknown or not named', () => {
    expect(pickOpenChoice(choices, 'dentist')).toBeNull();
    expect(pickOpenChoice(choices, 'gone')).toBeNull();
    expect(pickOpenChoice(choices, null)).toBeNull();
  });
});
