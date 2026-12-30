import { describe, expect, it } from 'vitest';
import { ApiError } from '../lib/api-error';
import { isTeamUnknown, selectSignInOffer, selectTeamSeat } from './team-join.core';

const FREE = { size: 4, memberCount: 3, signedCount: 3 };
const FULL = { size: 4, memberCount: 4, signedCount: 4 };
const UNREAD = { data: undefined };
const READ = { registration: { data: { registration: null } }, profile: { data: {} } };

// @FollowsBlueprint test-pure-unit
describe('selectTeamSeat', () => {
  it('offers the seat left in a team', () => {
    expect(selectTeamSeat({ ...READ, completeness: FREE })).toBe('open');
  });

  it('says a team is full', () => {
    expect(selectTeamSeat({ ...READ, completeness: FULL })).toBe('full');
  });

  it('tells a registered runner about his own registration, whatever the team holds', () => {
    expect(
      selectTeamSeat({ ...READ, registration: { data: { registration: {} } }, completeness: FULL }),
    ).toBe('mine');
  });

  it.each([{ registration: UNREAD }, { profile: UNREAD }])(
    'answers nothing while a fact is unread, %o',
    (unread) => {
      expect(selectTeamSeat({ ...READ, ...unread, completeness: FREE })).toBe('unread');
    },
  );
});

describe('selectSignInOffer', () => {
  const SIGNED_OUT = { account: { data: { account: null } }, hasAskedToSignIn: false };

  it('offers a signed-out runner the button, then the form he asked for', () => {
    expect(selectSignInOffer(SIGNED_OUT)).toBe('button');
    expect(selectSignInOffer({ ...SIGNED_OUT, hasAskedToSignIn: true })).toBe('form');
  });

  it.each([UNREAD, { data: { account: {} } }])('offers nothing for %o', (account) => {
    expect(selectSignInOffer({ ...SIGNED_OUT, account })).toBe('none');
  });
});

describe('isTeamUnknown', () => {
  const GONE = new ApiError(404, null);

  it('is the answer for a team never read, and for no other failure', () => {
    expect(isTeamUnknown({ data: undefined, error: GONE })).toBe(true);
    expect(isTeamUnknown({ data: undefined, error: new ApiError(500, null) })).toBe(false);
  });

  it('leaves alone the team on screen when a later reading no longer finds it', () => {
    expect(isTeamUnknown({ data: {}, error: GONE })).toBe(false);
  });
});
