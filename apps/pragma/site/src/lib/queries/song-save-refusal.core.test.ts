import { describe, expect, it } from 'vitest';
import { ApiError } from '../api.client';
import { ChangeSetAsideError } from '../change-set-aside.utils';
import {
  NO_SAVE_REFUSAL,
  selectLastSongWriteFailure,
  selectSongSaveRefusal,
} from './song-save-refusal.core';

const HOLDER_ID = '0b6f1f5e-3c56-4b8e-9d63-0f5b4b1f2a10';
const TAKEN_TRACK_REFUSAL = new ApiError(409, 'update 409', {
  error: 'deezer-track-taken',
  songId: HOLDER_ID,
  songTitle: 'Get Lucky',
});

// @FollowsBlueprint test-pure-unit
describe('selectSongSaveRefusal', () => {
  it('reads a taken Deezer track as a refusal naming the song that holds it', () => {
    expect(selectSongSaveRefusal(TAKEN_TRACK_REFUSAL)).toEqual({
      isGenericFailureShown: false,
      takenTrack: { songId: HOLDER_ID, songTitle: 'Get Lucky' },
    });
  });

  it('has nothing to say for a change set aside, whose notice already tells it', () => {
    expect(selectSongSaveRefusal(new ChangeSetAsideError())).toBe(NO_SAVE_REFUSAL);
  });

  it('reads any other API answer as a failed save with nothing more to say', () => {
    expect(selectSongSaveRefusal(new ApiError(400, 'create 400', null))).toEqual({
      isGenericFailureShown: true,
      takenTrack: null,
    });
    expect(
      selectSongSaveRefusal(new ApiError(409, 'create 409', { error: 'something-else' })),
    ).toEqual({ isGenericFailureShown: true, takenTrack: null });
  });

  it('reads a failure that is not an API answer the same way', () => {
    expect(selectSongSaveRefusal(new TypeError('offline'))).toEqual({
      isGenericFailureShown: true,
      takenTrack: null,
    });
  });

  it('names no song for an error that carries the same body without being an API answer', () => {
    const lookalike = Object.assign(new Error('update 409'), { body: TAKEN_TRACK_REFUSAL.body });
    expect(selectSongSaveRefusal(lookalike)).toEqual({
      isGenericFailureShown: true,
      takenTrack: null,
    });
  });

  it('starts a form with nothing refused', () => {
    expect(NO_SAVE_REFUSAL).toEqual({ isGenericFailureShown: false, takenTrack: null });
  });
});

describe('selectLastSongWriteFailure', () => {
  it('shows nothing when the last write went through', () => {
    expect(selectLastSongWriteFailure(false, TAKEN_TRACK_REFUSAL)).toEqual({
      isGenericFailureShown: false,
      takenTrack: null,
    });
  });

  it('names the holder instead of the generic line when the write lost the Deezer track', () => {
    expect(selectLastSongWriteFailure(true, TAKEN_TRACK_REFUSAL)).toEqual({
      isGenericFailureShown: false,
      takenTrack: { songId: HOLDER_ID, songTitle: 'Get Lucky' },
    });
  });

  it('shows the generic line for any other failed write', () => {
    expect(selectLastSongWriteFailure(true, new ApiError(500, 'update 500', null))).toEqual({
      isGenericFailureShown: true,
      takenTrack: null,
    });
  });
});
