import { describe, expect, it } from 'vitest';
import { selectLastSongWriteError } from './song-write-failure.core';

// @FollowsBlueprint test-pure-unit
describe('selectLastSongWriteError', () => {
  const refusal = new Error('update 409');

  it('answers the error of the last write for this song when it failed', () => {
    expect(
      selectLastSongWriteError(
        [
          { variables: { id: 'song-1' } },
          { variables: { id: 'song-2' }, error: new Error('other song') },
          { variables: { id: 'song-1' }, error: refusal },
        ],
        'song-1',
      ),
    ).toBe(refusal);
  });

  it('keeps the refusal of this song when another song is written after it', () => {
    expect(
      selectLastSongWriteError(
        [
          { variables: { id: 'song-1' }, error: refusal },
          { variables: { id: 'song-2' }, error: null },
        ],
        'song-1',
      ),
    ).toBe(refusal);
  });

  it('answers nothing once a later write for this song went through', () => {
    expect(
      selectLastSongWriteError(
        [{ variables: { id: 'song-1' }, error: refusal }, { variables: { id: 'song-1' } }],
        'song-1',
      ),
    ).toBe(null);
  });

  it('answers nothing for a failed write that carries no error', () => {
    expect(selectLastSongWriteError([{ variables: { id: 'song-1' } }], 'song-1')).toBe(null);
  });

  it('ignores a write whose variables name no song', () => {
    const nameless = [null, 'song-1', { title: 'Feeling Good' }].map((variables) => ({
      variables,
      error: refusal,
    }));
    expect(selectLastSongWriteError(nameless, 'song-1')).toBeNull();
  });
});
