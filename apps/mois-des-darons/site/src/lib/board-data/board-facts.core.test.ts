import { describe, expect, it } from 'vitest';
import type { Success } from '../queries/successes.queries';
import { buildBoardFacts } from './board-facts.core';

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
