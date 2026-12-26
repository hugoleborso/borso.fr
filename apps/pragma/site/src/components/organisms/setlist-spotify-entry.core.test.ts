import { describe, expect, it } from 'vitest';
import type { SpotifyConnectionView } from '../../lib/queries/spotify.queries';
import { selectSetlistSpotifyEntry } from './setlist-spotify-entry.core';

const CONNECTED: SpotifyConnectionView = {
  status: 'connected',
  accountId: 'account-hugo',
  accountName: 'Hugo B.',
};
const PLAYLIST = { id: 'p1', accountId: 'account-hugo', exportedAt: '2026-12-26T10:00:00.000Z' };

// @FollowsBlueprint test-pure-unit
describe('selectSetlistSpotifyEntry', () => {
  it('stays dimmed and points nowhere until the connection is read', () => {
    expect(
      selectSetlistSpotifyEntry({ connection: undefined, playlist: null, isExporting: false }),
    ).toStrictEqual({ labelKey: 'setlist.spotify.playlist', hintKey: null, canExport: false });
  });

  it.each(['none', 'expired', 'unavailable'] as const)(
    'stays dimmed and points to the Band tab when the connection is %s',
    (status) => {
      expect(
        selectSetlistSpotifyEntry({
          connection: { ...CONNECTED, status },
          playlist: PLAYLIST,
          isExporting: false,
        }),
      ).toStrictEqual({
        labelKey: 'setlist.spotify.playlist',
        hintKey: 'setlist.spotify.whereToConnect',
        canExport: false,
      });
    },
  );

  it.each([
    ['create', 'no playlist', null],
    ['create', 'a playlist of another account', { ...PLAYLIST, accountId: 'account-lea' }],
    ['update', 'a playlist of the connected account', PLAYLIST],
  ] as const)('offers to %s with %s', (action, _case, playlist) => {
    expect(
      selectSetlistSpotifyEntry({ connection: CONNECTED, playlist, isExporting: false }),
    ).toStrictEqual({ labelKey: `setlist.spotify.${action}`, hintKey: null, canExport: true });
  });

  it('cannot be tapped again while the export is on its way', () => {
    expect(
      selectSetlistSpotifyEntry({ connection: CONNECTED, playlist: null, isExporting: true }),
    ).toStrictEqual({ labelKey: 'setlist.spotify.create', hintKey: null, canExport: false });
  });
});
