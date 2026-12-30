import { describe, expect, it } from 'vitest';
import {
  buildCatalogFilterSearch,
  type CatalogSong,
  describeCatalogBody,
  describeSongToLearn,
  isMatchingSearch,
  isMatchingStatusFilter,
  parseCatalogFilter,
  selectCatalogEmptyMessageKey,
  selectFanWishedSongs,
  selectSongsToLearn,
  selectVisibleSongs,
  sortSongsByTitle,
  toSongCard,
} from './catalog-page.core';

const SONGS: readonly CatalogSong[] = [
  { title: 'Slow Burn', artist: 'The Embers', status: 'concert_ready' },
  { title: 'Lightning', artist: 'Volt', status: 'rehearsed' },
  { title: 'Afterglow', artist: 'Nova Reef', status: 'concert_ready' },
];

// @FollowsBlueprint test-pure-unit
describe('buildCatalogFilterSearch', () => {
  it('names a chosen filter in the address', () => {
    expect(buildCatalogFilterSearch('learning')).toEqual({ filter: 'learning' });
  });

  it('leaves the address bare for every song', () => {
    expect(buildCatalogFilterSearch('all')).toEqual({});
  });
});

describe('parseCatalogFilter', () => {
  it('reads the to play filter from the address', () => {
    expect(parseCatalogFilter('to_play')).toBe('to_play');
  });

  it('reads a filter named in the address', () => {
    expect(parseCatalogFilter('learning')).toBe('learning');
  });

  it('falls back to every song for a missing or unknown filter', () => {
    expect(parseCatalogFilter(null)).toBe('all');
    expect(parseCatalogFilter('studies')).toBe('all');
  });
});

const SLOW_BURN: CatalogSong = {
  title: 'Slow Burn',
  artist: 'The Embers',
  status: 'concert_ready',
};
const LIGHTNING: CatalogSong = { title: 'Lightning', artist: 'Volt', status: 'rehearsed' };

describe('isMatchingSearch', () => {
  const song = SLOW_BURN;

  it('matches everything when the query is blank', () => {
    expect(isMatchingSearch(song, '   ')).toBe(true);
  });

  it('matches on the title, ignoring case', () => {
    expect(isMatchingSearch(song, 'slow')).toBe(true);
  });

  it('matches on the artist', () => {
    expect(isMatchingSearch(song, 'embers')).toBe(true);
  });

  it('does not match an unrelated query', () => {
    expect(isMatchingSearch(song, 'zzz')).toBe(false);
  });
});

describe('isMatchingStatusFilter', () => {
  const song = LIGHTNING;

  it('matches every song under the all filter', () => {
    expect(isMatchingStatusFilter(song, 'all')).toBe(true);
  });

  it("matches only the song's own status", () => {
    expect(isMatchingStatusFilter(song, 'rehearsed')).toBe(true);
    expect(isMatchingStatusFilter(song, 'wip')).toBe(false);
  });
});

describe('sortSongsByTitle', () => {
  it('orders by title without mutating the input', () => {
    expect(sortSongsByTitle(SONGS).map((song) => song.title)).toEqual([
      'Afterglow',
      'Lightning',
      'Slow Burn',
    ]);
    expect(SONGS[0]?.title).toBe('Slow Burn');
  });
});

describe('selectVisibleSongs', () => {
  it('applies the status filter and the search together', () => {
    expect(selectVisibleSongs(SONGS, 'concert_ready', 'nova').map((song) => song.title)).toEqual([
      'Afterglow',
    ]);
  });

  it('returns everything under the all filter and a blank search', () => {
    expect(selectVisibleSongs(SONGS, 'all', '')).toHaveLength(3);
  });
});

describe('selectCatalogEmptyMessageKey', () => {
  it('says no song matches when a search is typed', () => {
    expect(selectCatalogEmptyMessageKey(' slow ', 'learning')).toBe('catalog.emptySearch');
  });

  it('says the catalogue is empty with no search, spaces included', () => {
    expect(selectCatalogEmptyMessageKey('', 'all')).toBe('catalog.emptyList');
    expect(selectCatalogEmptyMessageKey('   ', 'all')).toBe('catalog.emptyList');
  });

  it('says there is nothing to learn under To learn', () => {
    expect(selectCatalogEmptyMessageKey('', 'learning')).toBe('catalog.emptyToLearn');
  });
});

describe('selectSongsToLearn', () => {
  const songs = [
    { id: 'song-1', ...SLOW_BURN },
    { id: 'song-2', ...LIGHTNING },
    { id: 'song-3', title: 'Afterglow', artist: 'Nova Reef', status: 'wip' },
  ];

  it('keeps the queue order, one row per song with its instruments and its lowest score', () => {
    const queue = [
      { songId: 'song-2', instrumentId: 'bass', score: 6, isReady: false },
      { songId: 'song-1', instrumentId: 'voice', score: null, isReady: null },
      { songId: 'song-2', instrumentId: 'voice', score: 3, isReady: false },
      { songId: 'song-1', instrumentId: 'bass', score: 5, isReady: null },
      { songId: 'song-2', instrumentId: 'keys', score: null, isReady: false },
    ];
    expect(selectSongsToLearn(songs, queue, '')).toEqual([
      { song: songs[1], instrumentIds: ['bass', 'voice', 'keys'], lowestScore: 3 },
      { song: songs[0], instrumentIds: ['voice', 'bass'], lowestScore: 5 },
    ]);
  });

  it('leaves out a ready song, a song no longer in the catalogue and a song the search misses', () => {
    const queue = [
      { songId: 'song-1', instrumentId: 'bass', score: 9, isReady: true },
      { songId: 'gone', instrumentId: 'bass', score: 1, isReady: false },
      { songId: 'song-3', instrumentId: 'bass', score: 1, isReady: false },
      { songId: 'song-2', instrumentId: 'bass', score: 1, isReady: false },
    ];
    expect(selectSongsToLearn(songs, queue, 'volt').map((entry) => entry.song.id)).toEqual([
      'song-2',
    ]);
  });

  it('leaves out a song every study of which is ready, with no search typed', () => {
    const queue = [
      { songId: 'song-1', instrumentId: 'bass', score: 9, isReady: true },
      { songId: 'song-2', instrumentId: 'bass', score: 4, isReady: false },
    ];
    expect(selectSongsToLearn(songs, queue, '').map((entry) => entry.song.id)).toEqual(['song-2']);
  });
});

describe('describeSongToLearn', () => {
  const instrumentsById = {
    bass: { id: 'bass', name: 'Bass', icon: 'bass' as const },
    voice: { id: 'voice', name: 'Voice', icon: 'mic-vocal' as const },
    backing: { id: 'backing', name: 'Backing vocals', icon: 'mic-vocal' as const },
    other: { id: 'other', name: 'Kazoo', icon: 'music' as const },
  };

  it('draws each instrument as its glyph, named for a screen reader, then the lowest score', () => {
    expect(
      describeSongToLearn(
        { song: null, instrumentIds: ['bass', 'voice', 'gone'], lowestScore: 4 },
        instrumentsById,
      ),
    ).toEqual({
      instruments: [
        { instrumentId: 'bass', name: 'Bass', icon: 'bass', isNameNeeded: false },
        { instrumentId: 'voice', name: 'Voice', icon: 'mic-vocal', isNameNeeded: false },
      ],
      detail: '· 4/10',
    });
  });

  it('keeps the word beside the generic glyph and beside a glyph two instruments share', () => {
    const { instruments } = describeSongToLearn(
      { song: null, instrumentIds: ['voice', 'backing', 'other', 'bass'], lowestScore: null },
      instrumentsById,
    );
    expect(instruments.map((instrument) => [instrument.name, instrument.isNameNeeded])).toEqual([
      ['Voice', true],
      ['Backing vocals', true],
      ['Kazoo', true],
      ['Bass', false],
    ]);
  });

  it('draws the glyphs alone when no score is set', () => {
    expect(
      describeSongToLearn(
        { song: null, instrumentIds: ['bass'], lowestScore: null },
        instrumentsById,
      ).detail,
    ).toBe('');
  });

  it('writes the score alone when no instrument is known', () => {
    expect(
      describeSongToLearn({ song: null, instrumentIds: ['gone'], lowestScore: 0 }, instrumentsById),
    ).toEqual({ instruments: [], detail: '0/10' });
  });
});

describe('toSongCard', () => {
  const SOURCE_TRACKS = [{ deezerTrackId: '1', deezerAlbumId: '11', title: 'Thunderstruck' }];

  it('draws a song as its card, with the line under the title and the kind of its first chart', () => {
    expect(
      toSongCard(
        {
          id: 'song-1',
          title: 'Lightning',
          status: 'rehearsed',
          sourceTracks: SOURCE_TRACKS,
          deezerAlbumId: 'album-9',
          charts: [{ kind: 'pdf' }, { kind: 'chordpro' }],
        },
        'Volt',
      ),
    ).toEqual({
      id: 'song-1',
      title: 'Lightning',
      detail: 'Volt',
      instruments: [],
      sourceTracks: SOURCE_TRACKS,
      deezerAlbumId: 'album-9',
      status: 'rehearsed',
      chartKind: 'pdf',
    });
  });

  it('carries the instrument glyphs drawn before the line', () => {
    const bass = { instrumentId: 'bass', name: 'Bass', icon: 'bass' as const, isNameNeeded: false };
    expect(
      toSongCard(
        {
          id: 'song-1',
          title: 'Lightning',
          status: 'rehearsed',
          sourceTracks: [],
          deezerAlbumId: null,
          charts: [],
        },
        '· 4/10',
        [bass],
      ).instruments,
    ).toEqual([bass]);
  });

  it('draws no chart kind for a song with no chart', () => {
    expect(
      toSongCard(
        {
          id: 'song-1',
          title: 'Lightning',
          status: 'rehearsed',
          sourceTracks: [],
          deezerAlbumId: null,
          charts: [],
        },
        'Volt',
      ).chartKind,
    ).toBeNull();
  });
});

describe('selectFanWishedSongs', () => {
  it('keeps the songs a fan wished for that match the search', () => {
    const songs = [
      { id: 'a', title: 'Nova', artist: 'Band', status: 'idea' },
      { id: 'b', title: 'Riff', artist: 'Band', status: 'idea' },
      { id: 'c', title: 'Nocturne', artist: 'Other', status: 'wip' },
    ];
    expect(selectFanWishedSongs(songs, ['a', 'c'], '').map((song) => song.id)).toEqual(['a', 'c']);
    expect(selectFanWishedSongs(songs, ['a', 'c'], 'other').map((song) => song.id)).toEqual(['c']);
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeCatalogBody', () => {
  const nothing = { isLoading: false, isListShown: false, isKnownEmpty: false };

  it.each([
    ['loading', 'read', 3, { ...nothing, isLoading: true }],
    ['loading', 'read', 0, { ...nothing, isLoading: true }],
    ['read', 'read', 3, { ...nothing, isListShown: true }],
    ['unread', 'unread', 3, { ...nothing, isListShown: true }],
    ['read', 'read', 0, { ...nothing, isKnownEmpty: true }],
    ['read', 'loading', 0, nothing],
    ['unread', 'unread', 0, nothing],
  ] as const)('with cards %s, a list %s and %i cards, shows %o', (cards, list, count, body) => {
    expect(describeCatalogBody({ cards, list }, count)).toEqual(body);
  });
});
