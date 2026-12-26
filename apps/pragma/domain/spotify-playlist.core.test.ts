import { describe, expect, it } from 'vitest';
import {
  listSpotifyTrackIds,
  listTracksOffSpotify,
  resolveSetlistSpotifyPlaylist,
  selectPlaylistAction,
  selectSpotifyTrackId,
} from './spotify-playlist.core';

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

function linkTo(url: string, provider = 'spotify') {
  return { url, provider };
}

function pasted(...urls: string[]) {
  return selectSpotifyTrackId({ spotifyTrackId: null, links: urls.map((url) => linkTo(url)) });
}

describe('selectSpotifyTrackId', () => {
  it('prefers the resolved track to a pasted one', () => {
    const links = [linkTo('https://open.spotify.com/track/pasted1')];
    expect(selectSpotifyTrackId({ spotifyTrackId: 'resolved1', links })).toBe('resolved1');
    expect(selectSpotifyTrackId({ spotifyTrackId: null, links })).toBe('pasted1');
  });

  it.each([
    'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc',
    'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC/',
    'https://open.spotify.com/intl-fr/track/4uLU6hMCjMI75M1A2tKUQC',
    'https://open.spotify.com/intl-pt-BR/track/4uLU6hMCjMI75M1A2tKUQC#0:10',
  ])('reads the track of %s', (address) => {
    expect(pasted(address)).toBe('4uLU6hMCjMI75M1A2tKUQC');
  });

  it.each([
    'https://open.spotify.com/album/abc',
    'https://open.spotify.com/playlist/abc',
    'https://open.spotify.com/track/',
    'https://open.spotify.com/track/abc/more',
    'https://open.spotify.com/track/a%20b',
    'https://open.spotify.com/user/track/abc',
    'https://open.spotify.com/x/intl-fr/track/abc',
    'https://example.com/track/abc',
    'not an address',
  ])('reads no track in %s', (address) => {
    expect(pasted(address)).toBeNull();
  });

  it('takes the first track address among the Spotify links, past an album', () => {
    expect(
      pasted(
        'https://open.spotify.com/album/abc',
        'https://open.spotify.com/track/first',
        'https://open.spotify.com/track/second',
      ),
    ).toBe('first');
  });

  it('reads no track in a link of another provider, nor without a link', () => {
    const links = [linkTo('https://open.spotify.com/track/abc', 'other')];
    expect(selectSpotifyTrackId({ spotifyTrackId: null, links })).toBeNull();
    expect(pasted()).toBeNull();
  });
});

const ASKED_AND_ABSENT = {
  id: 'absent',
  title: 'Absent',
  sourceTracks: [],
  spotifyTrackId: null,
  spotifyCheckedAt: '2026-12-26T10:00:00.000Z',
  isrcs: ['USQX91300108'],
  links: [],
};
const WITHOUT_ISRC = {
  ...ASKED_AND_ABSENT,
  id: 'no-isrc',
  title: 'No ISRC',
  spotifyCheckedAt: null,
  isrcs: ['?'],
};
const NEVER_ASKED = { ...ASKED_AND_ABSENT, id: 'never-asked', spotifyCheckedAt: null };
const FOUND = { ...ASKED_AND_ABSENT, id: 'found', spotifyTrackId: 'track1' };
const PASTED = {
  ...ASKED_AND_ABSENT,
  id: 'pasted',
  links: [linkTo('https://open.spotify.com/track/abc')],
};
const SONGS = [ASKED_AND_ABSENT, WITHOUT_ISRC, NEVER_ASKED, FOUND, PASTED];

function entriesOf(...songIds: string[]) {
  return songIds.map((songId) => ({ songId }));
}

function buildSourceTrack(deezerTrackId: string, spotifyTrackId: string | null) {
  return {
    deezerTrackId,
    deezerAlbumId: null,
    title: `Source ${deezerTrackId}`,
    artist: 'AC/DC',
    durationSeconds: 292,
    isrcs: ['AUAP09000045'],
    spotifyTrackId,
    spotifyCheckedAt: '2026-12-26T10:00:00.000Z',
  };
}

const MASHUP = {
  ...PASTED,
  id: 'mashup',
  title: 'Mashup',
  sourceTracks: [
    buildSourceTrack('1', 'track1'),
    buildSourceTrack('2', null),
    { ...buildSourceTrack('3', null), spotifyCheckedAt: null, isrcs: ['?'] },
    { ...buildSourceTrack('4', null), spotifyCheckedAt: null },
    buildSourceTrack('5', 'track5'),
  ],
};

describe('listSpotifyTrackIds', () => {
  it('lists the source tracks Spotify has, in order', () => {
    expect(listSpotifyTrackIds(MASHUP)).toStrictEqual(['track1', 'track5']);
  });

  it('never falls back to the own track of a song whose source tracks Spotify lacks', () => {
    const sourceTracks = [buildSourceTrack('2', null)];
    expect(listSpotifyTrackIds({ ...FOUND, sourceTracks })).toStrictEqual([]);
  });

  it('lists the own track of a song without source tracks, resolved or pasted', () => {
    expect(listSpotifyTrackIds(FOUND)).toStrictEqual(['track1']);
    expect(listSpotifyTrackIds(PASTED)).toStrictEqual(['abc']);
    expect(listSpotifyTrackIds(NEVER_ASKED)).toStrictEqual([]);
  });
});

describe('listTracksOffSpotify', () => {
  const ABSENT_ROW = { key: 'absent', songId: 'absent', songTitle: 'Absent', trackTitle: null };

  it('lists the songs Spotify lacks and the songs with no ISRC, in the order of the setlist', () => {
    const setlistEntries = entriesOf('found', 'no-isrc', 'never-asked', 'pasted', 'absent');
    expect(listTracksOffSpotify(setlistEntries, SONGS)).toStrictEqual([
      { key: 'no-isrc', songId: 'no-isrc', songTitle: 'No ISRC', trackTitle: null },
      ABSENT_ROW,
    ]);
  });

  it('names each source track Spotify lacks or that has no ISRC, with its song', () => {
    const mashupRow = { songId: 'mashup', songTitle: 'Mashup' };
    expect(listTracksOffSpotify(entriesOf('mashup'), [MASHUP])).toStrictEqual([
      { key: 'mashup:2', ...mashupRow, trackTitle: 'Source 2' },
      { key: 'mashup:3', ...mashupRow, trackTitle: 'Source 3' },
    ]);
  });

  it('lists a song played twice once, and nothing of a song outside the setlist or unknown', () => {
    const setlistEntries = entriesOf('absent', 'unknown', 'absent');
    expect(listTracksOffSpotify(setlistEntries, SONGS)).toStrictEqual([ABSENT_ROW]);
  });
});

describe('selectPlaylistAction', () => {
  it('updates the playlist the connected account holds', () => {
    expect(selectPlaylistAction({ accountId: 'account-1' }, { accountId: 'account-1' })).toBe(
      'update',
    );
  });

  it('creates one when there is none, or when another account holds it', () => {
    expect(selectPlaylistAction(null, { accountId: 'account-1' })).toBe('create');
    expect(selectPlaylistAction(null, { accountId: null })).toBe('create');
    expect(selectPlaylistAction({ accountId: 'account-1' }, { accountId: 'account-2' })).toBe(
      'create',
    );
  });
});
