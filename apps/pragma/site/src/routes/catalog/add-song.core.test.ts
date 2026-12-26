import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import { describe, expect, it } from 'vitest';
import {
  applyPickedTrack,
  applySourceTracks,
  buildAddSongPath,
  buildNewSongPayload,
  canAddSong,
  readSearchedTitle,
  shouldSearchMusicServiceFor,
  shouldSearchOwnTrackFor,
  startAddSongDraft,
} from './add-song.core';

const TRACK = {
  deezerTrackId: '67238735',
  title: 'Get Lucky',
  artist: 'Daft Punk',
  album: 'Random Access Memories',
  deezerAlbumId: '6575789',
  durationSeconds: 369,
  isrcs: ['USQX91300108'],
};

const SOURCES = {
  sourceTracks: [
    {
      deezerTrackId: '92720046',
      deezerAlbumId: null,
      title: 'Thunderstruck',
      artist: 'AC/DC',
      durationSeconds: 292,
      isrcs: ['AUAP09000014'],
    },
  ],
  durationSeconds: 330,
  isDurationTyped: true,
};
const NO_SOURCES = { sourceTracks: [], durationSeconds: null, isDurationTyped: false };

describe('startAddSongDraft', () => {
  it('starts from the typed title, as an idea with no artist', () => {
    expect(startAddSongDraft('Get')).toEqual({
      title: 'Get',
      artist: '',
      status: 'idea',
      pickedTrack: null,
      ...NO_SOURCES,
    });
  });
});

describe('applyPickedTrack', () => {
  it('fills the title and the artist from the picked track and keeps the status', () => {
    const draft = { ...startAddSongDraft('get luck'), status: 'wip' as const };
    expect(applyPickedTrack(draft, TRACK)).toEqual({
      title: 'Get Lucky',
      artist: 'Daft Punk',
      status: 'wip',
      pickedTrack: TRACK,
      ...NO_SOURCES,
    });
  });

  it('drops a duration typed for source tracks taken away since', () => {
    const draft = { ...startAddSongDraft(''), durationSeconds: 330, isDurationTyped: true };
    expect(applyPickedTrack(draft, TRACK)).toMatchObject(NO_SOURCES);
  });
});

describe('applySourceTracks', () => {
  const picked = applyPickedTrack(startAddSongDraft(''), TRACK);

  it('removes the picked track once a source track is there, and keeps the name', () => {
    expect(applySourceTracks(picked, SOURCES)).toEqual({
      title: 'Get Lucky',
      artist: 'Daft Punk',
      status: 'idea',
      pickedTrack: null,
      ...SOURCES,
    });
  });

  it('keeps the picked track beside an empty list', () => {
    expect(applySourceTracks(picked, NO_SOURCES)).toEqual(picked);
  });
});

describe('shouldSearchOwnTrackFor', () => {
  it('searches a typed title until a track is picked or a source track is added', () => {
    const draft = startAddSongDraft('Get Lucky');
    expect(shouldSearchOwnTrackFor('Get Lucky', draft)).toBe(true);
    expect(shouldSearchOwnTrackFor('Get Lucky', applyPickedTrack(draft, TRACK))).toBe(false);
    expect(shouldSearchOwnTrackFor('Get Lucky', applySourceTracks(draft, SOURCES))).toBe(false);
  });
});

describe('canAddSong', () => {
  it('needs a title', () => {
    expect(canAddSong(startAddSongDraft('  '))).toBe(false);
    expect(canAddSong(startAddSongDraft('Get Lucky'))).toBe(true);
  });
});

describe('shouldSearchMusicServiceFor', () => {
  it('searches once two letters are typed and no track is picked', () => {
    expect(shouldSearchMusicServiceFor('G', null)).toBe(false);
    expect(shouldSearchMusicServiceFor('  G  ', null)).toBe(false);
    expect(shouldSearchMusicServiceFor('Ge', null)).toBe(true);
    expect(shouldSearchMusicServiceFor('Get Lucky', TRACK)).toBe(false);
  });
});

describe('buildNewSongPayload', () => {
  it('sends the typed fields alone when no track was picked', () => {
    expect(buildNewSongPayload({ ...startAddSongDraft(' Riff '), artist: ' Us ' })).toEqual({
      title: 'Riff',
      artist: 'Us',
      status: 'idea',
      durationSeconds: null,
      sourceTracks: [],
    });
  });

  it('carries the source tracks and the estimated duration, and no Deezer track of its own', () => {
    const draft = applySourceTracks(applyPickedTrack(startAddSongDraft(''), TRACK), SOURCES);
    expect(buildNewSongPayload(draft)).toEqual({
      title: 'Get Lucky',
      artist: 'Daft Punk',
      status: 'idea',
      durationSeconds: 330,
      sourceTracks: SOURCES.sourceTracks,
    });
  });

  it("carries the picked track's album, cover, length and codes", () => {
    expect(buildNewSongPayload(applyPickedTrack(startAddSongDraft(''), TRACK))).toEqual({
      title: 'Get Lucky',
      artist: 'Daft Punk',
      status: 'idea',
      album: 'Random Access Memories',
      deezerTrackId: '67238735',
      deezerAlbumId: '6575789',
      durationSeconds: 369,
      isrcs: ['USQX91300108'],
    });
  });
});

describe('buildAddSongPath', () => {
  it('opens the empty page when nothing was searched', () => {
    expect(buildAddSongPath('   ')).toBe('/catalog/add');
  });

  it('carries the searched title, trimmed and encoded', () => {
    expect(buildAddSongPath(' get lucky & co ')).toBe('/catalog/add?title=get+lucky+%26+co');
  });
});

describe('readSearchedTitle', () => {
  it('reads the searched title, trimmed, and nothing when the address holds none', () => {
    expect(readSearchedTitle(new URLSearchParams({ title: ' get lucky ' }))).toBe('get lucky');
    expect(readSearchedTitle(new URLSearchParams())).toBe('');
  });

  it('keeps no more letters than a title may have', () => {
    const title = 'a'.repeat(SONG_TEXT_FIELD_MAX_LENGTH);
    expect(readSearchedTitle(new URLSearchParams({ title: `${title}b` }))).toBe(title);
  });
});
