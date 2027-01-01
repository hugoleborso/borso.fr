import { describe, expect, it } from 'vitest';
import type { SpotifyConnectionView } from '../../lib/queries/spotify.queries';
import { projectBandSpotifyRow } from './band-spotify-row.core';

function connectionIn(status: SpotifyConnectionView['status']): SpotifyConnectionView {
  return { status, accountId: 'account-hugo', accountName: 'Hugo B.' };
}

const ONLINE = { isOnline: true, isStarting: false };

function offlineRow(status: SpotifyConnectionView['status']) {
  return projectBandSpotifyRow({ ...ONLINE, connection: connectionIn(status), isOnline: false });
}

// @FollowsBlueprint test-pure-unit
describe('projectBandSpotifyRow', () => {
  it('says nothing until the connection is read, with or without the network', () => {
    const unread = {
      accountName: null,
      stateKey: null,
      actionKey: null,
      isCutOff: false,
      isDisabled: false,
    };
    expect(projectBandSpotifyRow({ ...ONLINE, connection: undefined })).toEqual(unread);
    expect(projectBandSpotifyRow({ ...ONLINE, connection: undefined, isOnline: false })).toEqual(
      unread,
    );
  });

  it.each([
    ['unavailable', null, 'band.spotify.unavailable', null],
    ['none', null, null, 'band.spotify.connect'],
    ['connected', 'Hugo B.', null, 'band.spotify.change'],
    ['expired', null, 'band.spotify.expired', 'band.spotify.reconnect'],
  ] as const)('reads a connection that is %s', (status, accountName, stateKey, actionKey) => {
    expect(projectBandSpotifyRow({ ...ONLINE, connection: connectionIn(status) })).toEqual({
      accountName,
      stateKey,
      actionKey,
      isCutOff: false,
      isDisabled: false,
    });
  });

  it('names no account when Spotify gave none', () => {
    const nameless = { ...connectionIn('connected'), accountName: null };
    expect(projectBandSpotifyRow({ ...ONLINE, connection: nameless }).accountName).toBeNull();
  });

  it('is cut off without the network, where there is something to press', () => {
    expect(offlineRow('none')).toMatchObject({ isCutOff: true, isDisabled: true });
    expect(offlineRow('unavailable')).toMatchObject({ isCutOff: false, isDisabled: false });
  });

  it('takes no second press while Spotify is opening', () => {
    expect(
      projectBandSpotifyRow({ ...ONLINE, connection: connectionIn('none'), isStarting: true }),
    ).toMatchObject({ isCutOff: false, isDisabled: true });
  });
});
