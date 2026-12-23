import { describe, expect, it } from 'vitest';
import { adminChangeSchema } from './members.schema';

// @FollowsBlueprint test-pure-unit
describe('adminChangeSchema', () => {
  it('takes the admin right as a yes or a no, and nothing beside it', () => {
    expect(adminChangeSchema.parse({ isAdmin: true })).toEqual({ isAdmin: true });
    expect(adminChangeSchema.parse({ isAdmin: false })).toEqual({ isAdmin: false });
    expect(adminChangeSchema.safeParse({}).success).toBe(false);
    expect(adminChangeSchema.safeParse({ isAdmin: 'false' }).success).toBe(false);
    expect(adminChangeSchema.safeParse({ isAdmin: true, goalPoints: 1 }).success).toBe(false);
  });
});
