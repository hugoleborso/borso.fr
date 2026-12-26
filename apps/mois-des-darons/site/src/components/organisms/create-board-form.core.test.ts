import { describe, expect, it } from 'vitest';
import { readNewBoard } from './create-board-form.core';

// @FollowsBlueprint test-pure-unit
describe('readNewBoard', () => {
  it('starts an empty board under the trimmed name', () => {
    expect(readNewBoard(' Pantoufle dort-il ? ')).toEqual({
      name: 'Pantoufle dort-il ?',
      components: [],
    });
  });

  it('takes the longest name the API takes, and no longer one', () => {
    expect(readNewBoard('a'.repeat(40))?.name).toHaveLength(40);
    expect(readNewBoard('a'.repeat(41))).toBeNull();
  });

  it('refuses a name made of spaces', () => {
    expect(readNewBoard('   ')).toBeNull();
  });
});
