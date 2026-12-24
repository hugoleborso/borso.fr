import { describe, expect, it } from 'vitest';
import { selectAccountRefusal } from './account-refusal.core';

// @FollowsBlueprint test-pure-unit
describe('selectAccountRefusal', () => {
  it.each([
    'INVALID_USERNAME_OR_PASSWORD',
    'INVALID_USERNAME',
    'USERNAME_TOO_SHORT',
    'USERNAME_TOO_LONG',
    'PASSWORD_TOO_LONG',
  ])('gives one answer to every sign-in that fails, %s included', (code) => {
    expect(selectAccountRefusal(code)).toBe('sign-in-refused');
  });

  it.each(['USERNAME_IS_ALREADY_TAKEN', 'FAILED_TO_CREATE_USER'])(
    'says the pseudo is taken for %s, the second being the loser of two sign-ups at once',
    (code) => {
      expect(selectAccountRefusal(code)).toBe('pseudo-taken');
    },
  );

  it('answers nothing for a code it does not know, so the failure reaches Sentry', () => {
    expect(selectAccountRefusal('INTERNAL_SERVER_ERROR')).toBeNull();
    expect(selectAccountRefusal(null)).toBeNull();
  });
});
