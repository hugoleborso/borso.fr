import { createCollection } from '@tanstack/react-db';
import { describe, expect, it } from 'vitest';
import { stayOpenThroughFailedFirstRead } from './failed-first-read.utils';

const SONG = { id: 'song-1' };

// @FollowsBlueprint test-pure-unit
describe('stayOpenThroughFailedFirstRead', () => {
  it('keeps the collection open when its first read fails, and shows the rows of the next one', () => {
    const later: (() => void)[] = [];
    const songs = createCollection<typeof SONG, string>({
      id: 'songs',
      getKey: ({ id }) => id,
      sync: stayOpenThroughFailedFirstRead({
        rowUpdateMode: 'full',
        sync: ({ begin, write, commit, fail }) => {
          later.push(() => {
            begin();
            write({ type: 'insert', value: SONG });
            void commit();
          });
          fail(new Error('cut'));
        },
      }),
    });
    const watching = songs.subscribeChanges(() => undefined);
    expect(songs.status).toBe('ready');
    expect(songs.size).toBe(0);
    for (const answer of later) answer();
    expect(songs.toArray.map(({ id }) => id)).toEqual(['song-1']);
    expect(songs.config.sync.rowUpdateMode).toBe('full');
    watching.unsubscribe();
  });
});
