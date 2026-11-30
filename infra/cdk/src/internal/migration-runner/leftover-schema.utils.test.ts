import { describe, expect, it } from 'vitest';
import { shouldDropLeftoverBeforeCreate } from './leftover-schema.utils.js';

// @FollowsBlueprint test-pure-unit
describe('shouldDropLeftoverBeforeCreate', () => {
  it('drops a preview schema, which a failed create may have left half built', () => {
    expect(shouldDropLeftoverBeforeCreate('pr_436')).toBe(true);
  });

  it('never drops the production schema', () => {
    expect(shouldDropLeftoverBeforeCreate('prod')).toBe(false);
  });
});
