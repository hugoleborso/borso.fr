import { describe, expect, it } from 'vitest';
import { resolveSetlistSpotifyPlaylist } from './spotify-playlist.core';

const STORED = {
  id: 'playlist-1',
  accountId: 'account-1',
  exportedAt: new Date('2026-12-26T10:00:00.000Z'),
};

// @FollowsBlueprint test-pure-unit
describe('resolveSetlistSpotifyPlaylist', () => {
  it('reads the playlist, the account that holds it and the time of the export', () => {
    expect(resolveSetlistSpotifyPlaylist(STORED)).toStrictEqual({
      id: 'playlist-1',
      accountId: 'account-1',
      exportedAt: '2026-12-26T10:00:00.000Z',
    });
  });

  it('reads no playlist when any of the three is missing', () => {
    for (const missing of [{ id: null }, { accountId: null }, { exportedAt: null }]) {
      expect(resolveSetlistSpotifyPlaylist({ ...STORED, ...missing })).toBeNull();
    }
  });
});
