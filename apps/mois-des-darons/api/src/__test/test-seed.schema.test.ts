import { describe, expect, it } from 'vitest';
import { testSeedSchema } from './test-seed.schema';

// @FollowsBlueprint test-pure-unit
describe('testSeedSchema', () => {
  it('takes the instant to seed around, or none', () => {
    expect(testSeedSchema.safeParse({ now: '2027-01-17T12:00:00+01:00' }).success).toBe(true);
    expect(testSeedSchema.safeParse({}).success).toBe(true);
  });

  it('refuses a date with no offset, and a field it does not read', () => {
    expect(testSeedSchema.safeParse({ now: '2027-01-17T12:00:00' }).success).toBe(false);
    expect(testSeedSchema.safeParse({ day: 17 }).success).toBe(false);
  });
});
