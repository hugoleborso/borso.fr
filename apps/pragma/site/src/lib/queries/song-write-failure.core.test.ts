import { describe, expect, it } from 'vitest';
import { ChangeSetAsideError } from '../change-set-aside.utils';
import {
  didLastSongWriteFail,
  selectLastSongWriteError,
  selectSongThatLostItsLastWrite,
} from './song-write-failure.core';

// @FollowsBlueprint test-pure-unit
describe('didLastSongWriteFail', () => {
  it('answers no when nothing has been written', () => {
    expect(didLastSongWriteFail([], 'song-1')).toBe(false);
  });

  it('answers no when the failed write named another song', () => {
    expect(didLastSongWriteFail([{ variables: { id: 'song-2' }, status: 'error' }], 'song-1')).toBe(
      false,
    );
  });

  it('answers yes when the last write for this song failed', () => {
    expect(
      didLastSongWriteFail(
        [
          { variables: { id: 'song-1' }, status: 'success' },
          { variables: { id: 'song-2' }, status: 'error' },
          { variables: { id: 'song-1', artist: 'Nina Simone' }, status: 'error' },
        ],
        'song-1',
      ),
    ).toBe(true);
  });

  it('forgets a failure the operator has since written over', () => {
    expect(
      didLastSongWriteFail(
        [
          { variables: { id: 'song-1' }, status: 'error' },
          { variables: { id: 'song-1' }, status: 'success' },
        ],
        'song-1',
      ),
    ).toBe(false);
  });

  it('ignores a write whose variables name no song', () => {
    expect(
      didLastSongWriteFail(
        [
          { variables: null, status: 'error' },
          { variables: 'song-1', status: 'error' },
          { variables: { title: 'Feeling Good' }, status: 'error' },
        ],
        'song-1',
      ),
    ).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectLastSongWriteError', () => {
  const refusal = new Error('update 409');

  it('answers the error of the last write for this song when it failed', () => {
    expect(
      selectLastSongWriteError(
        [
          { variables: { id: 'song-1' }, status: 'success' },
          { variables: { id: 'song-2' }, status: 'error', error: new Error('other song') },
          { variables: { id: 'song-1' }, status: 'error', error: refusal },
        ],
        'song-1',
      ),
    ).toBe(refusal);
  });

  it('keeps the refusal of this song when another song is written after it', () => {
    expect(
      selectLastSongWriteError(
        [
          { variables: { id: 'song-1' }, status: 'error', error: refusal },
          { variables: { id: 'song-2' }, status: 'success', error: null },
        ],
        'song-1',
      ),
    ).toBe(refusal);
  });

  it('answers nothing once a later write for this song went through', () => {
    expect(
      selectLastSongWriteError(
        [
          { variables: { id: 'song-1' }, status: 'error', error: refusal },
          { variables: { id: 'song-1' }, status: 'success' },
        ],
        'song-1',
      ),
    ).toBe(null);
  });

  it('answers nothing for a failed write that carries no error', () => {
    expect(
      selectLastSongWriteError([{ variables: { id: 'song-1' }, status: 'error' }], 'song-1'),
    ).toBe(null);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectSongThatLostItsLastWrite', () => {
  it('answers nothing when nothing has been written', () => {
    expect(selectSongThatLostItsLastWrite([])).toBe(null);
  });

  it('answers nothing when every last write went through', () => {
    expect(
      selectSongThatLostItsLastWrite([
        { variables: { id: 'song-1' }, status: 'success' },
        { variables: { id: 'song-2' }, status: 'success' },
      ]),
    ).toBe(null);
  });

  it('names the song whose last write failed', () => {
    expect(
      selectSongThatLostItsLastWrite([
        { variables: { id: 'song-1' }, status: 'success' },
        { variables: { id: 'song-2' }, status: 'error' },
      ]),
    ).toBe('song-2');
  });

  it('forgets a failure the operator has since written over', () => {
    expect(
      selectSongThatLostItsLastWrite([
        { variables: { id: 'song-1' }, status: 'error' },
        { variables: { id: 'song-1' }, status: 'success' },
      ]),
    ).toBe(null);
  });

  it('answers the most recently fired failure when two songs failed', () => {
    expect(
      selectSongThatLostItsLastWrite([
        { variables: { id: 'song-1' }, status: 'error' },
        { variables: { id: 'song-2' }, status: 'error' },
      ]),
    ).toBe('song-2');
  });

  it('ignores a write whose variables name no song', () => {
    expect(
      selectSongThatLostItsLastWrite([
        { variables: null, status: 'error' },
        { variables: { title: 'Feeling Good' }, status: 'error' },
      ]),
    ).toBe(null);
  });

  it('still names the song when a failed create, which names none, follows it', () => {
    const failedUpdateOfSongOne = { variables: { id: 'song-1' }, status: 'error' } as const;
    const failedCreateNamingNoSong = {
      variables: { title: 'Feeling Good' },
      status: 'error',
    } as const;
    expect(selectSongThatLostItsLastWrite([failedUpdateOfSongOne, failedCreateNamingNoSong])).toBe(
      'song-1',
    );
  });
});

// @FollowsBlueprint test-pure-unit
describe('a song write the outbox set aside', () => {
  it('is said by its notice, never by the song nor the catalogue', () => {
    const setAside = {
      variables: { id: 'song-1' },
      status: 'error',
      error: new ChangeSetAsideError(),
    } as const;
    expect(didLastSongWriteFail([setAside], 'song-1')).toBe(false);
    expect(selectSongThatLostItsLastWrite([setAside])).toBeNull();
  });
});
