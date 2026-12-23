import { describe, expect, it } from 'vitest';
import { COMPETITION_ENDS_AT, COMPETITION_STARTS_AT, selectPhase } from './competition-phase.core';

// @FollowsBlueprint test-pure-unit
describe('selectPhase', () => {
  it('starts running at the Paris midnight of 1 January 2027', () => {
    expect(selectPhase(new Date('2026-12-31T22:59:59.999Z'))).toBe('before');
    expect(selectPhase(new Date('2026-12-31T23:00:00.000Z'))).toBe('running');
  });

  it('is over at the Paris midnight of 1 February 2027', () => {
    expect(selectPhase(new Date('2027-01-31T22:59:59.999Z'))).toBe('running');
    expect(selectPhase(new Date('2027-01-31T23:00:00.000Z'))).toBe('over');
  });

  it('publishes the two instants a screen counts down to', () => {
    expect(COMPETITION_STARTS_AT.toISOString()).toBe('2026-12-31T23:00:00.000Z');
    expect(COMPETITION_ENDS_AT.toISOString()).toBe('2027-01-31T23:00:00.000Z');
  });
});
