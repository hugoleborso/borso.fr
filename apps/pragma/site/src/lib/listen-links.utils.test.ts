import { describe, expect, it } from 'vitest';
import {
  buildDeezerTarget,
  buildSearchTerms,
  buildSpotifyPlaylistAddress,
  buildSpotifyTarget,
  type ListenSubject,
  selectSongListenLinks,
} from './listen-links.utils';

function subject(overrides: Partial<ListenSubject> = {}): ListenSubject {
  return {
    title: 'Get Lucky',
    artist: 'Daft Punk',
    deezerTrackId: '67238735',
    spotifyTrackId: null,
    ...overrides,
  };
}

describe('buildSearchTerms', () => {
  it('names the artist before the title, which is the order both services rank by', () => {
    expect(buildSearchTerms(subject())).toBe('Daft Punk Get Lucky');
  });

  it('collapses the gap a missing artist would leave', () => {
    expect(buildSearchTerms(subject({ artist: '' }))).toBe('Get Lucky');
  });

  it('collapses a run of spaces inside the terms', () => {
    expect(buildSearchTerms(subject({ artist: 'Daft   Punk' }))).toBe('Daft Punk Get Lucky');
  });
});

describe('buildDeezerTarget', () => {
  it('points straight at the track when the song names one', () => {
    expect(buildDeezerTarget(subject())).toEqual({
      provider: 'deezer',
      address: 'https://www.deezer.com/track/67238735',
      isExact: true,
    });
  });

  it('falls back to a search when the song names no track', () => {
    expect(buildDeezerTarget(subject({ deezerTrackId: null }))).toEqual({
      provider: 'deezer',
      address: 'https://www.deezer.com/search/Daft%20Punk%20Get%20Lucky',
      isExact: false,
    });
  });

  it('treats a blank track id as none', () => {
    expect(buildDeezerTarget(subject({ deezerTrackId: '   ' })).isExact).toBe(false);
  });

  it('escapes what a track id could carry', () => {
    expect(buildDeezerTarget(subject({ deezerTrackId: 'a/b' })).address).toBe(
      'https://www.deezer.com/track/a%2Fb',
    );
  });
});

describe('buildSpotifyTarget', () => {
  it('points straight at the track once the song names one', () => {
    expect(buildSpotifyTarget(subject({ spotifyTrackId: '2Foc5Q5nqNiosCNqttzHof' }))).toEqual({
      provider: 'spotify',
      address: 'https://open.spotify.com/track/2Foc5Q5nqNiosCNqttzHof',
      isExact: true,
    });
  });

  it('falls back to a search for a song Spotify never resolved', () => {
    expect(buildSpotifyTarget(subject())).toEqual({
      provider: 'spotify',
      address: 'https://open.spotify.com/search/Daft%20Punk%20Get%20Lucky',
      isExact: false,
    });
  });

  it('treats a blank track id as none', () => {
    expect(buildSpotifyTarget(subject({ spotifyTrackId: '   ' })).isExact).toBe(false);
  });

  it('escapes what a track id could carry', () => {
    expect(buildSpotifyTarget(subject({ spotifyTrackId: 'a/b' })).address).toBe(
      'https://open.spotify.com/track/a%2Fb',
    );
  });
});

describe('selectSongListenLinks', () => {
  const song = {
    title: 'Get Lucky',
    artist: 'Daft Punk',
    deezerTrackId: '67238735',
    spotifyTrackId: null,
    links: [
      { url: 'https://www.youtube.com/watch?v=5NV6Rdv1a3I', provider: 'youtube' as const },
      { url: 'https://www.deezer.com/track/67238735', provider: 'deezer' as const },
    ],
    sourceTracks: [],
  };

  it('gives the Deezer track, a Spotify search and each stored link, without repeating an address', () => {
    expect(selectSongListenLinks(song)).toEqual([
      { provider: 'deezer', address: 'https://www.deezer.com/track/67238735' },
      { provider: 'spotify', address: 'https://open.spotify.com/search/Daft%20Punk%20Get%20Lucky' },
      { provider: 'youtube', address: 'https://www.youtube.com/watch?v=5NV6Rdv1a3I' },
    ]);
  });

  it('opens the Deezer track in the Deezer app on an iPhone, once, beside the web links', () => {
    expect(selectSongListenLinks(song, { isIos: true })).toEqual([
      { provider: 'deezer', address: 'deezer://www.deezer.com/track/67238735' },
      { provider: 'spotify', address: 'https://open.spotify.com/search/Daft%20Punk%20Get%20Lucky' },
      { provider: 'youtube', address: 'https://www.youtube.com/watch?v=5NV6Rdv1a3I' },
    ]);
  });

  it('keeps a Deezer search on the web on an iPhone, since the app has no search address', () => {
    const stored = {
      url: 'https://www.deezer.com/search/Get%20Lucky',
      provider: 'deezer' as const,
    };
    expect(
      selectSongListenLinks({ ...song, deezerTrackId: null, links: [stored] }, { isIos: true }),
    ).toEqual([
      { provider: 'spotify', address: 'https://open.spotify.com/search/Daft%20Punk%20Get%20Lucky' },
      { provider: 'deezer', address: 'https://www.deezer.com/search/Get%20Lucky' },
    ]);
  });

  it('points Spotify at the stored track rather than at a search', () => {
    expect(
      selectSongListenLinks({ ...song, spotifyTrackId: '2Foc5Q5nqNiosCNqttzHof', links: [] }),
    ).toEqual([
      { provider: 'deezer', address: 'https://www.deezer.com/track/67238735' },
      { provider: 'spotify', address: 'https://open.spotify.com/track/2Foc5Q5nqNiosCNqttzHof' },
    ]);
  });

  it('keeps a stored Spotify link in place of the search', () => {
    const stored = { url: 'https://open.spotify.com/track/abc', provider: 'spotify' as const };
    expect(selectSongListenLinks({ ...song, deezerTrackId: null, links: [stored] })).toEqual([
      { provider: 'spotify', address: 'https://open.spotify.com/track/abc' },
    ]);
  });

  it('offers a song with source tracks only its stored links, never a search for its title', () => {
    const [youtube] = song.links;
    if (youtube === undefined) throw new Error('the song stores no link');
    const mashup = { ...song, deezerTrackId: null, links: [youtube], sourceTracks: [{}] };
    expect(selectSongListenLinks(mashup)).toEqual([
      { provider: 'youtube', address: 'https://www.youtube.com/watch?v=5NV6Rdv1a3I' },
    ]);
  });

  it('always offers Spotify, as a search for a song with no track id and no link', () => {
    expect(selectSongListenLinks({ ...song, deezerTrackId: null, links: [] })).toEqual([
      { provider: 'spotify', address: 'https://open.spotify.com/search/Daft%20Punk%20Get%20Lucky' },
    ]);
  });
});

describe('buildSpotifyPlaylistAddress', () => {
  it('points at the playlist, and escapes what would leave its path', () => {
    expect(buildSpotifyPlaylistAddress('37i9dQ')).toBe('https://open.spotify.com/playlist/37i9dQ');
    expect(buildSpotifyPlaylistAddress('a/b')).toBe('https://open.spotify.com/playlist/a%2Fb');
  });
});
