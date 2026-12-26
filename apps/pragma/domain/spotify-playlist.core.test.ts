import { describe, expect, it } from 'vitest';
import {
  listSongsOffSpotify,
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
  spotifyTrackId: null,
  spotifyCheckedAt: '2026-12-26T10:00:00.000Z',
  isrcs: ['USQX91300108'],
  links: [],
};
const WITHOUT_ISRC = { ...ASKED_AND_ABSENT, id: 'no-isrc', spotifyCheckedAt: null, isrcs: ['?'] };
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

describe('listSongsOffSpotify', () => {
  it('lists the songs Spotify lacks and the songs with no ISRC, in the order of the setlist', () => {
    const setlistEntries = entriesOf('found', 'no-isrc', 'never-asked', 'pasted', 'absent');
    expect(listSongsOffSpotify(setlistEntries, SONGS)).toStrictEqual([
      WITHOUT_ISRC,
      ASKED_AND_ABSENT,
    ]);
  });

  it('lists a song played twice once, and nothing of a song outside the setlist or unknown', () => {
    const setlistEntries = entriesOf('absent', 'unknown', 'absent');
    expect(listSongsOffSpotify(setlistEntries, SONGS)).toStrictEqual([ASKED_AND_ABSENT]);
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
