import { describe, expect, it } from 'vitest';
import {
  hasAccountChanged,
  isConnectionExpired,
  projectConnectionView,
  selectConnectionStatus,
  type SpotifyConnection,
} from './spotify-connection.core';

const AUTHORIZED_AT = new Date('2026-01-01T00:00:00.000Z');
const LAST_LIVE_INSTANT = new Date('2026-06-29T23:59:59.999Z');
const END_OF_THE_180TH_DAY = new Date('2026-06-30T00:00:00.000Z');
const CONNECTION: SpotifyConnection = {
  accountId: 'account-1',
  accountName: 'Hugo B.',
  authorizedAt: AUTHORIZED_AT,
  refusedAt: null,
};

// @FollowsBlueprint test-pure-unit
describe('isConnectionExpired', () => {
  it('ends 180 days after the approval', () => {
    expect(isConnectionExpired(CONNECTION, LAST_LIVE_INSTANT)).toBe(false);
    expect(isConnectionExpired(CONNECTION, END_OF_THE_180TH_DAY)).toBe(true);
  });

  it('ends as soon as Spotify refused the token', () => {
    expect(
      isConnectionExpired({ ...CONNECTION, refusedAt: AUTHORIZED_AT }, LAST_LIVE_INSTANT),
    ).toBe(true);
  });
});

describe('selectConnectionStatus', () => {
  it('answers each of the four statuses', () => {
    const now = LAST_LIVE_INSTANT;
    expect(selectConnectionStatus({ canReachSpotify: false, connection: CONNECTION, now })).toBe(
      'unavailable',
    );
    expect(selectConnectionStatus({ canReachSpotify: true, connection: null, now })).toBe('none');
    expect(selectConnectionStatus({ canReachSpotify: true, connection: CONNECTION, now })).toBe(
      'connected',
    );
    expect(
      selectConnectionStatus({
        canReachSpotify: true,
        connection: CONNECTION,
        now: END_OF_THE_180TH_DAY,
      }),
    ).toBe('expired');
  });
});

describe('projectConnectionView', () => {
  it('carries the status and the account, and no other column of the row', () => {
    const connection = { ...CONNECTION, refreshToken: 'secret' };
    expect(
      projectConnectionView({ canReachSpotify: true, connection, now: LAST_LIVE_INSTANT }),
    ).toStrictEqual({ status: 'connected', accountId: 'account-1', accountName: 'Hugo B.' });
  });

  it('names no account when none is connected', () => {
    expect(
      projectConnectionView({ canReachSpotify: true, connection: null, now: LAST_LIVE_INSTANT }),
    ).toStrictEqual({ status: 'none', accountId: null, accountName: null });
  });
});

describe('hasAccountChanged', () => {
  it('is true only when another account was connected before', () => {
    expect(hasAccountChanged(null, 'account-1')).toBe(false);
    expect(hasAccountChanged(CONNECTION, 'account-1')).toBe(false);
    expect(hasAccountChanged(CONNECTION, 'account-2')).toBe(true);
  });
});
