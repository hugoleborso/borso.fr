import { describe, expect, it } from 'vitest';
import { canSelfPunch } from './self-punch-authority.core';

const RUNNER = { isOrganiser: false, ownKey: 'camille' };

// @FollowsBlueprint test-pure-unit
describe('canSelfPunch', () => {
  it('lets the runner who holds the bib punch it, or any member of the relay team holding it', () => {
    expect(canSelfPunch(RUNNER, ['camille'])).toBe(true);
    expect(canSelfPunch(RUNNER, ['basile', 'camille', 'dana'])).toBe(true);
  });

  it('refuses a spectator, signed in or not, and another runner', () => {
    expect(canSelfPunch({ isOrganiser: false, ownKey: null }, ['camille'])).toBe(false);
    expect(canSelfPunch(RUNNER, ['basile'])).toBe(false);
  });

  it('refuses a signed-out visitor on a bib nobody holds by account', () => {
    expect(canSelfPunch({ isOrganiser: false, ownKey: null }, [null])).toBe(false);
  });

  it('lets an organiser punch any bib', () => {
    expect(canSelfPunch({ isOrganiser: true, ownKey: null }, [null])).toBe(true);
  });
});
