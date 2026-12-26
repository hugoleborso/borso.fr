import { describe, expect, it } from 'vitest';
import type { SpotifyConnectionView } from '../../lib/queries/spotify.queries';
import { projectBandSpotifyRow } from './band-spotify-row.core';

function connectionIn(status: SpotifyConnectionView['status']): SpotifyConnectionView {
  return { status, accountId: 'account-hugo', accountName: 'Hugo B.' };
}

// @FollowsBlueprint test-pure-unit
describe('projectBandSpotifyRow', () => {
  it('says nothing until the connection is read', () => {
    expect(projectBandSpotifyRow(undefined)).toEqual({
      accountName: null,
      stateKey: null,
      actionKey: null,
    });
  });

  it.each([
    ['unavailable', null, 'band.spotify.unavailable', null],
    ['none', null, null, 'band.spotify.connect'],
    ['connected', 'Hugo B.', null, 'band.spotify.change'],
    ['expired', null, 'band.spotify.expired', 'band.spotify.reconnect'],
  ] as const)('reads a connection that is %s', (status, accountName, stateKey, actionKey) => {
    expect(projectBandSpotifyRow(connectionIn(status))).toEqual({
      accountName,
      stateKey,
      actionKey,
    });
  });

  it('names no account when Spotify gave none', () => {
    const nameless = { ...connectionIn('connected'), accountName: null };
    expect(projectBandSpotifyRow(nameless).accountName).toBeNull();
  });
});
