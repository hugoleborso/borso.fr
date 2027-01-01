import { describe, expect, it } from 'vitest';
import {
  canAskSongPreview,
  buildOptimisticSong,
  describeSongUpdate,
  mergeSongUpdate,
  nameSongHeld,
} from './song-cache.core';

type ExistingSong = Parameters<typeof mergeSongUpdate>[0];

const CREATED_AT = '2026-08-15T00:00:00.000Z';

const EXISTING_SONG = {
  id: 'song-1',
  createdAt: CREATED_AT,
  title: 'Last Call',
  artist: 'Volt',
  status: 'rehearsed',
  links: [{ url: 'https://example.test/a', provider: 'other', comment: 'live take' }],
  origin: 'cover',
  charts: [],
  tonalityStart: 'F',
  tonalityEnd: null,
  defaultLineup: { 'member-1': ['instrument-1'] },
  baseEnergy: 4,
  deezerTrackId: null,
  deezerAlbumId: null,
  spotifyTrackId: null,
  spotifyCheckedAt: null,
  album: null,
  durationSeconds: null,
  isrcs: [],
  tags: [],
  sourceTracks: [],
  structureNotes: '',
  gimmickNotes: '',
  notes: '',
} satisfies ExistingSong;

const THUNDERSTRUCK = {
  deezerTrackId: '92719900',
  deezerAlbumId: '9410086',
  title: 'Thunderstruck',
  artist: 'AC/DC',
  durationSeconds: 292,
  isrcs: ['AUAP09000014'],
};
const HIGHWAY_TO_HELL = {
  ...THUNDERSTRUCK,
  deezerTrackId: '92720102',
  title: 'Highway to Hell',
  isrcs: ['AUAP07900028'],
};

// @FollowsBlueprint test-pure-unit
describe('buildOptimisticSong', () => {
  it('fills every field the server would have defaulted', () => {
    const song = buildOptimisticSong('temporary-1', CREATED_AT, {
      title: 'Afterglow',
      status: 'idea',
    });

    expect(song).toMatchObject({
      id: 'temporary-1',
      createdAt: CREATED_AT,
      title: 'Afterglow',
      status: 'idea',
      artist: '',
      links: [],
      defaultLineup: {},
      baseEnergy: null,
      charts: [],
      spotifyCheckedAt: null,
    });
  });

  it('keeps what the write said over the defaults', () => {
    const song = buildOptimisticSong('temporary-1', CREATED_AT, {
      title: 'Afterglow',
      status: 'idea',
      artist: 'Nova Reef',
      baseEnergy: 7,
    });

    expect(song.artist).toBe('Nova Reef');
    expect(song.baseEnergy).toBe(7);
  });

  it('gives a link without a comment the empty one a read would answer with', () => {
    const song = buildOptimisticSong('temporary-1', CREATED_AT, {
      title: 'Afterglow',
      status: 'idea',
      links: [
        { url: 'https://example.test/a', provider: 'other' },
        { url: 'https://example.test/b', provider: 'youtube', comment: 'clip' },
      ],
    });

    expect(song.links).toEqual([
      { url: 'https://example.test/a', provider: 'other', comment: '' },
      { url: 'https://example.test/b', provider: 'youtube', comment: 'clip' },
    ]);
  });

  it('holds the source tracks in order, each still to ask Spotify about', () => {
    const song = buildOptimisticSong('temporary-1', CREATED_AT, {
      title: 'Mashup',
      status: 'idea',
      sourceTracks: [THUNDERSTRUCK, HIGHWAY_TO_HELL],
    });

    expect(song.sourceTracks).toEqual([
      { ...THUNDERSTRUCK, spotifyTrackId: null, spotifyCheckedAt: null },
      { ...HIGHWAY_TO_HELL, spotifyTrackId: null, spotifyCheckedAt: null },
    ]);
  });

  it('holds an empty list for a song saved without source tracks', () => {
    const song = buildOptimisticSong('temporary-1', CREATED_AT, { title: 'Solo', status: 'idea' });

    expect(song.sourceTracks).toEqual([]);
  });

  it('answers a lineup as the list shape a read always uses', () => {
    const song = buildOptimisticSong('temporary-1', CREATED_AT, {
      title: 'Afterglow',
      status: 'idea',
      defaultLineup: { 'member-1': 'instrument-1', 'member-2': null },
    });

    expect(song.defaultLineup).toEqual({ 'member-1': ['instrument-1'], 'member-2': [] });
  });
});

// @FollowsBlueprint test-pure-unit
describe('mergeSongUpdate', () => {
  it('takes the patched fields and keeps the rest', () => {
    const merged = mergeSongUpdate(EXISTING_SONG, { artist: 'Volt Collective' });

    expect(merged.artist).toBe('Volt Collective');
    expect(merged.title).toBe('Last Call');
    expect(merged.links).toEqual(EXISTING_SONG.links);
    expect(merged.defaultLineup).toEqual(EXISTING_SONG.defaultLineup);
  });

  it('replaces the links when the patch carries them', () => {
    const merged = mergeSongUpdate(EXISTING_SONG, {
      links: [{ url: 'https://example.test/c', provider: 'spotify' }],
    });

    expect(merged.links).toEqual([
      { url: 'https://example.test/c', provider: 'spotify', comment: '' },
    ]);
  });

  it('replaces the lineup when the patch carries it, in the read shape', () => {
    const merged = mergeSongUpdate(EXISTING_SONG, {
      defaultLineup: { 'member-2': 'instrument-2' },
    });

    expect(merged.defaultLineup).toEqual({ 'member-2': ['instrument-2'] });
  });

  it('keeps the Spotify answer of a source track the patch keeps', () => {
    const answered = {
      ...THUNDERSTRUCK,
      spotifyTrackId: 'spotify-1',
      spotifyCheckedAt: CREATED_AT,
    };

    const merged = mergeSongUpdate(
      { ...EXISTING_SONG, sourceTracks: [answered] },
      { sourceTracks: [HIGHWAY_TO_HELL, THUNDERSTRUCK] },
    );

    expect(merged.sourceTracks).toEqual([
      { ...HIGHWAY_TO_HELL, spotifyTrackId: null, spotifyCheckedAt: null },
      answered,
    ]);
  });

  it('reads an empty patch as no change at all', () => {
    expect(mergeSongUpdate(EXISTING_SONG, {})).toEqual(EXISTING_SONG);
  });
});

const { sourceTracks: _sourceTracks, ...SEEN } = EXISTING_SONG;

describe('describeSongUpdate', () => {
  const track = {
    deezerTrackId: 'deezer-0',
    deezerAlbumId: null,
    title: 'Thunderstruck',
    artist: 'AC/DC',
    durationSeconds: 200,
    isrcs: [],
  };
  const heldTrack = {
    ...track,
    deezerTrackId: 'deezer-9',
    spotifyTrackId: null,
    spotifyCheckedAt: null,
  };
  const asShown = { seen: 'as-shown' } as const;
  const held = { artist: 'Volt', baseEnergy: null, sourceTracks: [heldTrack] };

  it('keeps the body as it is given, with what the form showed of it', () => {
    const shown = { seen: { ...SEEN, artist: 'Amp' }, sourceTracksSeen: ['deezer-1'] };
    expect(describeSongUpdate({ artist: 'Ohm', sourceTracks: [track] }, shown, held)).toEqual({
      artist: 'Ohm',
      sourceTracks: [track],
      seen: shown,
    });
  });

  it('takes what the phone holds as seen when the change comes from no form', () => {
    expect(describeSongUpdate({ baseEnergy: 6, title: 'Naima' }, asShown, held)).toEqual({
      baseEnergy: 6,
      title: 'Naima',
      seen: { seen: { baseEnergy: null } },
    });
    expect(describeSongUpdate({ sourceTracks: [track] }, asShown, held)).toEqual({
      sourceTracks: [track],
      seen: { seen: {}, sourceTracksSeen: ['deezer-9'] },
    });
    expect(describeSongUpdate({ artist: 'Ohm' }, asShown)).toEqual({
      artist: 'Ohm',
      seen: { seen: {} },
    });
  });

  it('takes from the phone nothing a form said it showed', () => {
    const shown = { seen: { ...SEEN, artist: 'Amp' }, sourceTracksSeen: [] };
    expect(
      describeSongUpdate({ artist: 'Ohm', sourceTracks: [track] }, shown, held).seen,
    ).toStrictEqual({ seen: shown.seen, sourceTracksSeen: [] });
  });

  it('names no list seen for a change that leaves the source tracks alone', () => {
    const shown = { seen: { ...SEEN, artist: 'Amp' }, sourceTracksSeen: ['deezer-1'] };
    expect(describeSongUpdate({ artist: 'Ohm' }, shown, held)).toStrictEqual({
      artist: 'Ohm',
      seen: { seen: shown.seen },
    });
    expect(nameSongHeld({ artist: 'Ohm' }, held)).toStrictEqual({ seen: { artist: 'Volt' } });
    expect(nameSongHeld({ sourceTracks: undefined }, held)).toStrictEqual({ seen: {} });
    expect(nameSongHeld({ artist: 'Ohm', sourceTracks: [] }, held)).toStrictEqual({
      seen: { artist: 'Volt' },
      sourceTracksSeen: ['deezer-9'],
    });
  });
});

describe('the duration a change of a song draws', () => {
  const track = {
    deezerTrackId: 'deezer-0',
    deezerAlbumId: null,
    title: 'Thunderstruck',
    artist: 'AC/DC',
    durationSeconds: 200,
    isrcs: [],
  };

  it('draws the sum of the tracks a save names with no duration, as the server stores it', () => {
    const ownTrack = { ...EXISTING_SONG, durationSeconds: 250, sourceTracks: [] };
    expect(mergeSongUpdate(ownTrack, { sourceTracks: [track] }).durationSeconds).toBe(200);
    expect(mergeSongUpdate(ownTrack, { artist: 'Ohm' }).durationSeconds).toBe(250);
    expect(
      mergeSongUpdate(ownTrack, { sourceTracks: [track], durationSeconds: 330 }).durationSeconds,
    ).toBe(330);
    expect(
      buildOptimisticSong('song-2', CREATED_AT, {
        title: 'Mashup',
        status: 'idea',
        sourceTracks: [track],
        durationSeconds: null,
      }).durationSeconds,
    ).toBe(200);
  });
});

// @FollowsBlueprint test-pure-unit
describe('canAskSongPreview', () => {
  it('asks for a preview only online, for a song the server holds, once it is wanted', () => {
    const reach = { isEnabled: true, isOnServer: true, isOnline: true };
    expect(canAskSongPreview(reach)).toBe(true);
    expect(canAskSongPreview({ ...reach, isEnabled: false })).toBe(false);
    expect(canAskSongPreview({ ...reach, isOnServer: false })).toBe(false);
    expect(canAskSongPreview({ ...reach, isOnline: false })).toBe(false);
  });
});
