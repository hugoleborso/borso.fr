import { describe, expect, it } from 'vitest';
import { MAXIMUM_GROUP_NAME_LENGTH } from '@domain/group.types';
import { readGroupName } from './group-view.core';

function formWith(name: string | null): FormData {
  const form = new FormData();
  if (name !== null) form.set('name', name);
  return form;
}

// @FollowsBlueprint test-pure-unit
describe('the name a group form sends', () => {
  it('trims the name and keeps it within the limit', () => {
    expect(readGroupName(formWith('  Les cousins  '))).toBe('Les cousins');
    expect(readGroupName(formWith('x'.repeat(60)))).toHaveLength(MAXIMUM_GROUP_NAME_LENGTH);
  });

  it('reads an absent name as empty', () => {
    expect(readGroupName(formWith(null))).toBe('');
  });
});
