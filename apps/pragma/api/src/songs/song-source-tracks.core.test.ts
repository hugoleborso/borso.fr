import { describe, expect, it } from 'vitest';
import {
  clearOwnTrackOfSourcedSave,
  isOwnTrackOnlySave,
  isSaveMergedWithStoredTracks,
  resolveSavedDuration,
} from './song-source-tracks.core';

function track(durationSeconds: number | null, deezerTrackId = 'deezer-1') {
  return {
    deezerTrackId,
    deezerAlbumId: null,
    title: 'Thunderstruck',
    artist: 'AC/DC',
    durationSeconds,
    isrcs: [],
    spotifyTrackId: null,
    spotifyCheckedAt: null,
  };
}

// @FollowsBlueprint test-pure-unit
describe('clearOwnTrackOfSourcedSave', () => {
  it('empties every field of the own track when the save names source tracks', () => {
    const save = { title: 'Mashup', album: 'Discovery', sourceTracks: [track(200)] };
    expect(clearOwnTrackOfSourcedSave(save)).toStrictEqual({
      title: 'Mashup',
      sourceTracks: [track(200)],
      deezerTrackId: null,
      deezerAlbumId: null,
      album: null,
      isrcs: [],
      spotifyTrackId: null,
      spotifyCheckedAt: null,
    });
  });

  it.each([{ deezerTrackId: '1' }, { deezerTrackId: '1', sourceTracks: [] }])(
    'leaves a save without source tracks as it is',
    (save) => {
      expect(clearOwnTrackOfSourcedSave(save)).toBe(save);
    },
  );
});

describe('isOwnTrackOnlySave', () => {
  it.each([
    { deezerTrackId: '1' },
    { deezerAlbumId: '302127' },
    { album: 'Discovery' },
    { isrcs: ['USQX91300108'] },
    { spotifyTrackId: '5CMjjywI0eZMixPeqNd75R' },
  ])('is a save that names %o and says nothing of source tracks', (ownTrack) => {
    expect(isOwnTrackOnlySave(ownTrack)).toBe(true);
    expect(isOwnTrackOnlySave({ ...ownTrack, sourceTracks: [] })).toBe(false);
  });

  it('is not a save that empties the own track or names none of it', () => {
    expect(isOwnTrackOnlySave({ deezerTrackId: null, album: null, isrcs: [] })).toBe(false);
    expect(isOwnTrackOnlySave({})).toBe(false);
  });
});

describe('isSaveMergedWithStoredTracks', () => {
  it('is a save that names source tracks or empties the duration', () => {
    expect(isSaveMergedWithStoredTracks({ sourceTracks: [] })).toBe(true);
    expect(isSaveMergedWithStoredTracks({ durationSeconds: null })).toBe(true);
    expect(isSaveMergedWithStoredTracks({ durationSeconds: 330 })).toBe(false);
    expect(isSaveMergedWithStoredTracks({})).toBe(false);
  });
});

describe('resolveSavedDuration', () => {
  const sourceTracks = [track(200), track(100, 'deezer-2')];

  it('takes the duration the save names, else the sum of its source tracks', () => {
    expect(resolveSavedDuration({ durationSeconds: 330, sourceTracks })).toBe(330);
    expect(resolveSavedDuration({ durationSeconds: null, sourceTracks })).toBe(300);
    expect(resolveSavedDuration({ sourceTracks })).toBe(300);
    expect(resolveSavedDuration({ durationSeconds: null, sourceTracks: [] })).toBeNull();
  });

  it('keeps a stored duration a member typed, and brings the sum back when the save empties it', () => {
    const stored = { durationSeconds: 330, sourceTracks: [track(200)] };
    expect(resolveSavedDuration({ sourceTracks }, stored)).toBe(330);
    expect(resolveSavedDuration({ durationSeconds: null, sourceTracks }, stored)).toBe(300);
  });

  it('follows the source tracks when the stored duration was their sum', () => {
    const stored = { durationSeconds: 200, sourceTracks: [track(200)] };
    expect(resolveSavedDuration({ sourceTracks }, stored)).toBe(300);
    expect(resolveSavedDuration({ sourceTracks: [] }, stored)).toBeNull();
  });

  it('replaces the duration of the own track, and keeps it when no source track is added', () => {
    const stored = { durationSeconds: 250, sourceTracks: [] };
    expect(resolveSavedDuration({ sourceTracks }, stored)).toBe(300);
    expect(resolveSavedDuration({ sourceTracks: [] }, stored)).toBe(250);
  });
});
