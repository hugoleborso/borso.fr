import { describe, expect, it } from 'vitest';
import { goalChangeSchema } from './me.schema';

// @FollowsBlueprint test-pure-unit
describe('goalChangeSchema', () => {
  it('takes a goal inside the bounds a sign-up has', () => {
    expect(goalChangeSchema.parse({ goalPoints: 9_999 })).toEqual({ goalPoints: 9_999 });
    expect(goalChangeSchema.safeParse({ goalPoints: 10_000 }).success).toBe(false);
  });

  it('changes nothing but the goal', () => {
    expect(goalChangeSchema.safeParse({ goalPoints: 300, isAdmin: true }).success).toBe(false);
  });
});
