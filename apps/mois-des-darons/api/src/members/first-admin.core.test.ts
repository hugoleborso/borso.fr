import { describe, expect, it } from 'vitest';
import { selectFreshPseudo } from './first-admin.core';

const READ_AT = 1_000;
const ONE_MINUTE = 60_000;

// @FollowsBlueprint test-pure-unit
describe('selectFreshPseudo', () => {
  it('keeps the pseudo for one minute, then has the setting read anew', () => {
    const cached = { pseudo: 'Moustache', readAt: READ_AT };
    expect(selectFreshPseudo(cached, READ_AT)).toBe('Moustache');
    expect(selectFreshPseudo(cached, READ_AT + ONE_MINUTE - 1)).toBe('Moustache');
    expect(selectFreshPseudo(cached, READ_AT + ONE_MINUTE)).toBeNull();
  });

  it('has the setting read when it never was', () => {
    expect(selectFreshPseudo(undefined, READ_AT)).toBeNull();
  });
});
