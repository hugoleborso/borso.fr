import { describe, expect, it } from 'vitest';
import { standingsToolInputSchema } from './standings.schema';

// @FollowsBlueprint test-pure-unit
describe('standingsToolInputSchema', () => {
  it('leaves the race out unless it is asked for', () => {
    expect(standingsToolInputSchema.parse({})).toEqual({ race: false });
    expect(standingsToolInputSchema.parse({ race: true })).toEqual({ race: true });
    expect(standingsToolInputSchema.safeParse({ records: true }).success).toBe(false);
  });
});
