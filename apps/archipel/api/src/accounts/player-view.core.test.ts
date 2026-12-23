import { describe, expect, it } from 'vitest';
import { describePlayer, type StoredPlayer } from './player-view.core';

const DOMAIN = 'guest.archipel.invalid';

const GUEST: StoredPlayer = {
  id: 'p1',
  name: 'Théo',
  email: 'temp-abc@guest.archipel.invalid',
  isAnonymous: true,
  colour: null,
};

// @FollowsBlueprint test-pure-unit
describe('describePlayer', () => {
  it('shows a guest with no address and no way to sign in again', () => {
    expect(describePlayer(GUEST, { providers: [], passkeyCount: 0 }, DOMAIN)).toEqual({
      id: 'p1',
      nickname: 'Théo',
      colour: null,
      isGuest: true,
      email: null,
      signInMethods: [],
    });
  });

  it('hides the placeholder address of a player kept with a passkey alone', () => {
    const view = describePlayer(
      { ...GUEST, isAnonymous: false, colour: 'blue' },
      { providers: [], passkeyCount: 2 },
      DOMAIN,
    );
    expect(view).toMatchObject({
      isGuest: false,
      email: null,
      colour: 'blue',
      signInMethods: ['passkey'],
    });
  });

  it('lists every way a player signs in, in a fixed order, once each', () => {
    const view = describePlayer(
      { ...GUEST, email: 'ada@example.org', isAnonymous: false },
      { providers: ['credential', 'google', 'google', 'github'], passkeyCount: 1 },
      DOMAIN,
    );
    expect(view.signInMethods).toEqual(['google', 'passkey', 'password']);
    expect(view.email).toBe('ada@example.org');
  });

  it('reads an address that only ends like the guest domain as a real one', () => {
    const view = describePlayer(
      { ...GUEST, email: 'ada@notguest.archipel.invalid' },
      { providers: [], passkeyCount: 0 },
      DOMAIN,
    );
    expect(view.email).toBe('ada@notguest.archipel.invalid');
  });
});
