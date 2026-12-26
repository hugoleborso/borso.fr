import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api.client';
import { NetworkDropError } from '../../lib/read-batch.core';
import { selectExportRefusalKey, selectSetlistNotice } from './setlist-notice.core';

function refusal(body: unknown): ApiError {
  return new ApiError(409, 'spotify-playlist 409', body);
}

// @FollowsBlueprint test-pure-unit
describe('selectExportRefusalKey', () => {
  it.each([
    ['setlist-not-found', 'setlist.notFound'],
    ['spotify-not-connected', 'setlist.spotify.notConnected'],
    ['spotify-connection-expired', 'setlist.spotify.connectionExpired'],
    ['export-in-progress', 'setlist.spotify.exportInProgress'],
    ['no-song-on-spotify', 'setlist.spotify.noSong'],
    ['spotify-refused', 'setlist.spotify.refused'],
    ['a-code-of-a-later-version', 'setlist.spotify.refused'],
  ])('says %s as %s', (error, key) => {
    expect(selectExportRefusalKey(refusal({ error }))).toBe(key);
  });

  it.each([null, { error: 12 }])(
    'says Spotify refused when the answer names no code: %j',
    (body) => {
      expect(selectExportRefusalKey(refusal(body))).toBe('setlist.spotify.refused');
    },
  );

  it('says Spotify refused for an error that is no answer of the API', () => {
    const stranger = Object.assign(new Error('boom'), { body: { error: 'no-song-on-spotify' } });
    expect(selectExportRefusalKey(stranger)).toBe('setlist.spotify.refused');
  });

  it('says the export needs the network when the network cut it', () => {
    expect(selectExportRefusalKey(new NetworkDropError(new TypeError('offline')))).toBe(
      'common.needsNetwork',
    );
  });
});

describe('selectSetlistNotice', () => {
  const REFUSED = { kind: 'refused', error: refusal({ error: 'spotify-refused' }) } as const;

  it('says nothing when nothing was asked', () => {
    expect(selectSetlistNotice(null, null)).toBeNull();
  });

  it('says the copy before the export, since the copy was tapped last or lasts less', () => {
    expect(selectSetlistNotice('copied', REFUSED)).toStrictEqual({
      messageKey: 'setlist.orderCopied',
      role: 'status',
      brand: null,
    });
    expect(selectSetlistNotice('failed', { kind: 'exported' })).toStrictEqual({
      messageKey: 'setlist.failure.copyOrder',
      role: 'alert',
      brand: null,
    });
  });

  it('says the playlist is up to date', () => {
    expect(selectSetlistNotice(null, { kind: 'exported' })).toStrictEqual({
      messageKey: 'setlist.spotify.exported',
      role: 'status',
      brand: 'spotify',
    });
  });

  it('alerts with the reason of a refusal', () => {
    expect(selectSetlistNotice(null, REFUSED)).toStrictEqual({
      messageKey: 'setlist.spotify.refused',
      role: 'alert',
      brand: 'spotify',
    });
  });

  it('shows no logo on a refusal that does not name Spotify', () => {
    const cut = { kind: 'refused', error: new NetworkDropError(new TypeError('offline')) } as const;
    expect(selectSetlistNotice(null, cut)).toStrictEqual({
      messageKey: 'common.needsNetwork',
      role: 'alert',
      brand: null,
    });
  });
});
