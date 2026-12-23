import { describe, expect, it } from 'vitest';
import { ApiError } from '../api.client';
import { SAID_WHEN_TRACK_TAKEN, selectTakenTrack } from './song-save-refusal.core';

const HOLDER_ID = '0b6f1f5e-3c56-4b8e-9d63-0f5b4b1f2a10';
const TAKEN_TRACK_REFUSAL = new ApiError(409, 'update 409', {
  error: 'deezer-track-taken',
  songId: HOLDER_ID,
  songTitle: 'Get Lucky',
});

// @FollowsBlueprint test-pure-unit
describe('selectTakenTrack', () => {
  it('names the song that holds a taken Deezer track, which the form then says itself', () => {
    expect(selectTakenTrack(TAKEN_TRACK_REFUSAL)).toEqual({
      songId: HOLDER_ID,
      songTitle: 'Get Lucky',
    });
    expect(SAID_WHEN_TRACK_TAKEN.isSaidByScreen(TAKEN_TRACK_REFUSAL)).toBe(true);
  });

  it.each([
    ['no failure', null],
    ['an answer with no body', new ApiError(400, 'create 400', null)],
    ['another refusal', new ApiError(409, 'create 409', { error: 'something-else' })],
    ['a failure that is not an API answer', new TypeError('offline')],
    [
      'the same body on an error that is no API answer',
      Object.assign(new Error('update 409'), { body: TAKEN_TRACK_REFUSAL.body }),
    ],
  ])('leaves %s to the notice', (_case, error) => {
    expect(selectTakenTrack(error)).toBeNull();
    expect(SAID_WHEN_TRACK_TAKEN.isSaidByScreen(error)).toBe(false);
  });
});
