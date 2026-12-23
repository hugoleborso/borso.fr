import { describe, expect, it } from 'vitest';
import { projectCompetition } from './competition-view.core';

// @FollowsBlueprint test-pure-unit
describe('projectCompetition', () => {
  it('gives the phase with the instants a screen counts down to', () => {
    expect(projectCompetition(new Date('2027-01-15T08:30:00.000Z'))).toEqual({
      phase: 'running',
      now: '2027-01-15T08:30:00.000Z',
      startsAt: '2026-12-31T23:00:00.000Z',
      endsAt: '2027-01-31T23:00:00.000Z',
    });
  });
});
