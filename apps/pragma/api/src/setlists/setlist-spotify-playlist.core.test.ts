import { describe, expect, it } from 'vitest';
import type { SourceTrack } from '@domain/source-track.core';
import {
  chunkTrackUris,
  listAnsweredSongs,
  projectPlaylistContent,
} from './setlist-spotify-playlist.core';

const CHECKED_AT = new Date('2026-12-26T10:00:00.000Z');

function buildSong(id: string, spotifyTrackId: string | null) {
  return {
    id,
    title: id,
    spotifyTrackId,
    spotifyCheckedAt: CHECKED_AT,
    isrcs: [],
    links: [],
    sourceTracks: [],
  };
}

function buildSourceTrack(deezerTrackId: string, spotifyTrackId: string | null): SourceTrack {
  return {
    deezerTrackId,
    deezerAlbumId: null,
    title: deezerTrackId,
    artist: '',
    durationSeconds: null,
    isrcs: [],
    spotifyTrackId,
    spotifyCheckedAt: CHECKED_AT.toISOString(),
  };
}

function buildSourcedSong(id: string, sourceTracks: readonly SourceTrack[]) {
  return { ...buildSong(id, null), spotifyCheckedAt: null, sourceTracks };
}

// @FollowsBlueprint test-pure-unit
describe('projectPlaylistContent', () => {
  it('keeps the order, keeps a song played twice twice, and counts the songs left out', () => {
    const songs = [buildSong('one', 'track1'), buildSong('two', 'track2'), buildSong('off', null)];
    const setlistEntries = ['two', 'off', 'one', 'deleted', 'two', 'off'].map((songId) => ({
      songId,
    }));
    expect(projectPlaylistContent(setlistEntries, songs)).toStrictEqual({
      trackUris: ['spotify:track:track2', 'spotify:track:track1', 'spotify:track:track2'],
      missingCount: 1,
    });
  });

  it('exports the track a member pasted for a song Spotify lacks', () => {
    const links = [{ url: 'https://open.spotify.com/track/pasted1', provider: 'spotify' }];
    const songs = [{ ...buildSong('one', null), links }];
    expect(projectPlaylistContent([{ songId: 'one' }], songs)).toStrictEqual({
      trackUris: ['spotify:track:pasted1'],
      missingCount: 0,
    });
  });

  it('puts the source tracks of a song in its place, in order, and counts each one left out', () => {
    const mashup = buildSourcedSong('mashup', [
      buildSourceTrack('b', 'trackB'),
      buildSourceTrack('off', null),
      buildSourceTrack('a', 'trackA'),
    ]);
    const songs = [buildSong('one', 'track1'), mashup];
    const setlistEntries = [{ songId: 'mashup' }, { songId: 'one' }];
    expect(projectPlaylistContent(setlistEntries, songs)).toStrictEqual({
      trackUris: ['spotify:track:trackB', 'spotify:track:trackA', 'spotify:track:track1'],
      missingCount: 1,
    });
  });
});

describe('chunkTrackUris', () => {
  it.each([
    [0, []],
    [1, [1]],
    [100, [100]],
    [101, [100, 1]],
    [250, [100, 100, 50]],
  ])('cuts %i tracks into chunks of 100 at most, in order', (count, sizes) => {
    const trackUris = Array.from({ length: count }, (_, index) => `spotify:track:${String(index)}`);
    const chunks = chunkTrackUris(trackUris);
    expect(chunks.map((chunk) => chunk.length)).toStrictEqual(sizes);
    expect(chunks.flat()).toStrictEqual(trackUris);
  });
});

describe('listAnsweredSongs', () => {
  it('answers the songs Spotify was asked about, with nothing else of them', () => {
    const songs = [
      buildSong('found', 'track1'),
      buildSong('absent', null),
      { ...buildSong('never-asked', null), spotifyCheckedAt: null },
    ];
    expect(listAnsweredSongs(songs)).toStrictEqual([
      { id: 'found', spotifyTrackId: 'track1', spotifyCheckedAt: CHECKED_AT, sourceTracks: [] },
      { id: 'absent', spotifyTrackId: null, spotifyCheckedAt: CHECKED_AT, sourceTracks: [] },
    ]);
  });

  it('answers a song once Spotify was asked about one of its source tracks', () => {
    const neverAsked = { ...buildSourceTrack('new', null), spotifyCheckedAt: null };
    const sourceTracks = [neverAsked, buildSourceTrack('a', 'trackA')];
    const songs = [
      buildSourcedSong('mashup', sourceTracks),
      buildSourcedSong('unasked', [neverAsked]),
    ];
    expect(listAnsweredSongs(songs)).toStrictEqual([
      { id: 'mashup', spotifyTrackId: null, spotifyCheckedAt: null, sourceTracks },
    ]);
  });
});
