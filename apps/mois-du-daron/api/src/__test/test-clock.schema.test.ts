import { describe, expect, it } from 'vitest';
import { testClockSchema } from './test-clock.schema';

// @FollowsBlueprint test-pure-unit
describe('testClockSchema', () => {
  it('takes an instant with the Paris offset or in UTC', () => {
    expect(testClockSchema.safeParse({ now: '2027-01-01T00:00:00+01:00' }).success).toBe(true);
    expect(testClockSchema.safeParse({ now: '2026-12-31T23:00:00Z' }).success).toBe(true);
  });

  it('refuses a date with no offset, which every machine would read differently', () => {
    expect(testClockSchema.safeParse({ now: '2027-01-01T00:00:00' }).success).toBe(false);
    expect(testClockSchema.safeParse({ now: 'demain' }).success).toBe(false);
  });
});
