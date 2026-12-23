import { describe, expect, it } from 'vitest';
import { pickChosenId, readChosenId, withChosenId } from './chosen-identifier.store';

// @FollowsBlueprint test-pure-unit
describe('the chosen identifier of a new row', () => {
  it('stays the same for one creation, so the row on the screen is the row on the server', () => {
    const variables = { title: 'Strings' };
    const id = readChosenId(variables);
    expect(readChosenId(variables)).toBe(id);
    expect(withChosenId(variables)).toEqual({ title: 'Strings', id });
    expect(pickChosenId(variables)).toEqual({ id });
  });

  it('differs between two creations of the same words', () => {
    expect(readChosenId({ title: 'Strings' })).not.toBe(readChosenId({ title: 'Strings' }));
  });
});
