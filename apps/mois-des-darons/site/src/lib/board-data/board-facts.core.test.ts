import { describe, expect, it } from 'vitest';
import type { Success } from '../queries/successes.queries';
import type { Task } from '../queries/tasks.queries';
import { buildBoardData, buildBoardFacts } from './board-facts.core';

const TASK = {
  id: 'garage',
  limit: 'weekly',
  proposedBy: { memberId: 'perceuse', pseudo: 'Perceuse' },
} as const;

function buildSuccess(overrides: Partial<Success> = {}): Success {
  return {
    id: 's1',
    task: { id: 'garage', title: 'Trier le garage' },
    declaredBy: { memberId: 'moustache', pseudo: 'Moustache', photoVersion: null },
    declaredAt: '2027-01-05T08:20:00.000Z',
    points: 40,
    proof: 'none',
    isProofAdminsOnly: false,
    isRefused: false,
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('buildBoardFacts', () => {
  it('gives a success the value it has in each dimension, those of its task included', () => {
    expect(buildBoardFacts([buildSuccess()], [TASK])).toEqual([
      {
        points: 40,
        day: '2027-01-05',
        weekday: '2',
        hour: '9',
        member: 'moustache',
        task: 'garage',
        limit: 'weekly',
        proof: 'without',
        proposer: 'perceuse',
      },
    ]);
  });

  it('leaves a refused success out', () => {
    expect(buildBoardFacts([buildSuccess({ isRefused: true })], [TASK])).toEqual([]);
  });

  it('leaves out a success whose task is not read yet', () => {
    expect(buildBoardFacts([buildSuccess()], [])).toEqual([]);
  });

  it('reads the day and the hour in Paris, whatever the time zone of the phone', () => {
    const [newYear] = buildBoardFacts(
      [buildSuccess({ declaredAt: '2026-12-31T23:30:00.000Z' })],
      [TASK],
    );
    expect(newYear).toMatchObject({ day: '2027-01-01', weekday: '5', hour: '0' });
  });

  it('numbers a Sunday 7, the last day of the week', () => {
    const [sunday] = buildBoardFacts(
      [buildSuccess({ declaredAt: '2027-01-17T12:00:00.000Z' })],
      [TASK],
    );
    expect(sunday).toMatchObject({ weekday: '7', hour: '13' });
  });

  it.each(['visible', 'admins-only'] as const)('counts a %s photo as a photo', (proof) => {
    expect(buildBoardFacts([buildSuccess({ proof })], [TASK])).toMatchObject([{ proof: 'with' }]);
  });
});

describe('buildBoardData', () => {
  const adopted: Task = {
    id: 'garage',
    title: 'Trier le garage',
    detail: null,
    limit: 'weekly',
    proposedBy: { memberId: 'perceuse', pseudo: 'Perceuse' },
    submittedAt: '2026-12-20T11:00:00.000Z',
    status: { kind: 'adopted', points: 40 },
    votes: [],
  };
  const discarded: Task = {
    ...adopted,
    id: 'nap',
    status: { kind: 'discarded', reason: 'refused' },
  };
  const read = (now: string, successes: readonly Success[] = []) =>
    buildBoardData({ successes, tasks: [adopted, discarded], members: [], now });

  it('has no day before January, then each day begun in Paris, and never one of February', () => {
    expect(read('2026-12-24T11:00:00.000Z').days).toEqual([]);
    expect(read('2027-01-01T23:30:00.000Z').days).toEqual(['2027-01-01', '2027-01-02']);
    expect(read('2027-02-03T11:00:00.000Z').days.at(-1)).toBe('2027-01-31');
  });

  it('has the day of a success declared since the clock was read', () => {
    const { days, facts } = read('2027-01-04T11:00:00.000Z', [buildSuccess()]);
    expect(days.at(-1)).toBe('2027-01-05');
    expect(facts).toHaveLength(1);
  });

  it('keeps the adopted tasks alone', () => {
    expect(read('2027-01-04T11:00:00.000Z').tasks.map(({ id }) => id)).toEqual(['garage']);
  });
});
