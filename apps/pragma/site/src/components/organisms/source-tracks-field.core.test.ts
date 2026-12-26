import { SOURCE_TRACKS_MAX, type SourceTrackInput } from '@domain/source-track.core';
import { describe, expect, it } from 'vitest';
import {
  addTrack,
  isDurationAsked,
  isSourceTrackListFull,
  listSavedSourceTracks,
  NO_SOURCE_TRACKS,
  orderTracks,
  type PickedTrack,
  removeTrack,
  type SourceTracksDraft,
  typeDuration,
} from './source-tracks-field.core';

function track(deezerTrackId: string, durationSeconds: number | null): SourceTrackInput {
  return {
    deezerTrackId,
    deezerAlbumId: null,
    title: `Track ${deezerTrackId}`,
    artist: 'AC/DC',
    durationSeconds,
    isrcs: [`ISRC${deezerTrackId}`],
  };
}

const FIRST = track('a', 200);
const SECOND = track('b', 100);
const UNTIMED = track('c', null);

function pick(picked: SourceTrackInput, titleVersion: string | null = null): PickedTrack {
  return { ...picked, titleVersion };
}

const SUMMED: SourceTracksDraft = {
  sourceTracks: [FIRST, SECOND],
  durationSeconds: 300,
  isDurationTyped: false,
};
const TYPED: SourceTracksDraft = { ...SUMMED, durationSeconds: 330, isDurationTyped: true };

// @FollowsBlueprint test-pure-unit
describe('addTrack', () => {
  it('puts the track last and follows the sum', () => {
    expect(addTrack(addTrack(NO_SOURCE_TRACKS, pick(FIRST)), pick(SECOND))).toEqual(SUMMED);
  });

  it('adds nothing to the sum for a track with no duration', () => {
    expect(addTrack(SUMMED, pick(UNTIMED))).toMatchObject({
      sourceTracks: [FIRST, SECOND, UNTIMED],
      durationSeconds: 300,
    });
  });

  it('leaves a typed duration alone', () => {
    expect(addTrack(TYPED, pick(UNTIMED))).toEqual({
      ...TYPED,
      sourceTracks: [FIRST, SECOND, UNTIMED],
    });
  });

  it('keeps only what a source track is, out of a search hit', () => {
    const hit = { ...pick(FIRST), album: 'The Razors Edge', durationLabel: '3:20' };
    expect(addTrack(NO_SOURCE_TRACKS, hit).sourceTracks).toEqual([FIRST]);
  });

  it('names the version of the track after its title', () => {
    const live = addTrack(NO_SOURCE_TRACKS, pick(FIRST, '(Live)'));
    expect(live.sourceTracks).toEqual([{ ...FIRST, title: 'Track a (Live)' }]);
  });

  it('never adds a track twice', () => {
    expect(addTrack(SUMMED, pick(FIRST))).toBe(SUMMED);
  });

  it('adds none past the twelfth', () => {
    const full = Array.from({ length: SOURCE_TRACKS_MAX }, (_, index) => track(String(index), 1));
    const draft = { ...SUMMED, sourceTracks: full };
    expect(isSourceTrackListFull(full.slice(1))).toBe(false);
    expect(isSourceTrackListFull(full)).toBe(true);
    expect(addTrack(draft, pick(FIRST))).toBe(draft);
  });
});

// @FollowsBlueprint test-pure-unit
describe('removeTrack', () => {
  it('follows the sum of the tracks left, down to none', () => {
    const left = removeTrack(SUMMED, 'a');
    expect(left).toEqual({ sourceTracks: [SECOND], durationSeconds: 100, isDurationTyped: false });
    expect(removeTrack(left, 'b')).toEqual(NO_SOURCE_TRACKS);
  });

  it('leaves a typed duration alone', () => {
    expect(removeTrack(TYPED, 'a')).toEqual({ ...TYPED, sourceTracks: [SECOND] });
  });
});

// @FollowsBlueprint test-pure-unit
describe('orderTracks', () => {
  it('puts the tracks in the order given, with a typed duration left alone', () => {
    expect(orderTracks(TYPED, ['b', 'a'])).toEqual({ ...TYPED, sourceTracks: [SECOND, FIRST] });
  });

  it('keeps a track the order does not name, last', () => {
    const draft = { ...SUMMED, sourceTracks: [UNTIMED, FIRST, SECOND] };
    expect(orderTracks(draft, ['b', 'a']).sourceTracks).toEqual([SECOND, FIRST, UNTIMED]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('typeDuration', () => {
  it('takes the typed value in place of the sum', () => {
    expect(typeDuration(SUMMED, 330)).toEqual(TYPED);
  });

  it('brings the sum back when the field is emptied', () => {
    expect(typeDuration(TYPED, null)).toEqual(SUMMED);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isDurationAsked', () => {
  it('asks once a track is there, and as long as a typed value is kept', () => {
    expect(isDurationAsked(NO_SOURCE_TRACKS)).toBe(false);
    expect(isDurationAsked(SUMMED)).toBe(true);
    expect(isDurationAsked({ ...TYPED, sourceTracks: [] })).toBe(true);
  });
});

// @FollowsBlueprint test-pure-unit
describe('listSavedSourceTracks', () => {
  it('gives the tracks to save, in order', () => {
    expect(listSavedSourceTracks([SECOND, FIRST])).toEqual([SECOND, FIRST]);
  });
});
