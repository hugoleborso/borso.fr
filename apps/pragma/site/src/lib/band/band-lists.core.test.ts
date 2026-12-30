import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { describe, expect, it } from 'vitest';
import {
  bandListKey,
  FIELDS_ADDED_SINCE_KEPT,
  fillFieldsAddedSince,
  isBandListRead,
  isListInSync,
  isListRead,
  isPartMissing,
  isReadSince,
  judgePresence,
  judgeReadAgain,
  type ListsAfterChange,
  readBandListName,
  selectListAnswered,
  selectNextConcertId,
} from './band-lists.core';

// @FollowsBlueprint test-pure-unit
describe('bandListKey', () => {
  it('files each list under the query root that live messages name', () => {
    expect(bandListKey('sketchClips')).toEqual(['sketches', 'sketchClips']);
    expect(bandListKey('transitionNotes')).toEqual(['transition-comments', 'transitionNotes']);
  });

  it('keeps the names that are on the phones, so a change waiting there is still read', () => {
    expect(BAND_COLLECTION_NAMES.map((name) => bandListKey(name).join('/'))).toMatchSnapshot();
  });
});

// @FollowsBlueprint test-pure-unit
describe('readBandListName', () => {
  it('recognises each list of the band', () => {
    const names = BAND_COLLECTION_NAMES.map((name) => readBandListName(bandListKey(name)));
    expect(names).toEqual([...BAND_COLLECTION_NAMES]);
  });

  it.each([[['songs', 'list']], [['songs']], [[]], [['bars', 'songs']]])(
    'leaves every other read alone: %j',
    (queryKey) => {
      expect(readBandListName(queryKey)).toBeNull();
    },
  );
});

// @FollowsBlueprint test-pure-unit
describe('isListRead', () => {
  it('is false for a list nobody read, and true for one read whole', () => {
    expect(isListRead(undefined)).toBe(false);
    expect(isListRead({ etag: null, rows: [] })).toBe(true);
  });

  it('is true for a list known in part only when it is asked for a known part', () => {
    const entriesOfOneSetlist = { etag: null, rows: [], onlyOf: ['set-1'] };
    expect(isListRead(entriesOfOneSetlist, 'set-1')).toBe(true);
    expect(isListRead(entriesOfOneSetlist, 'set-2')).toBe(false);
    expect(isListRead(entriesOfOneSetlist)).toBe(false);
  });

  it('is true for the friends of the next concert only when they are asked for that concert', () => {
    const friends = { etag: null, rows: [], sessionId: 'concert-1' };
    expect(isListRead(friends, 'concert-1')).toBe(true);
    expect(isListRead(friends, 'concert-0')).toBe(false);
    expect(isListRead({ ...friends, sessionId: null }, 'concert-1')).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isPartMissing', () => {
  const entriesOfOneSetlist = { etag: null, rows: [], onlyOf: ['set-1'] };

  it('holds only for a part that a list known in part lacks', () => {
    expect(isPartMissing(entriesOfOneSetlist, 'set-2')).toBe(true);
    expect(isPartMissing(entriesOfOneSetlist, ['set-1', 'set-2'])).toBe(true);
    expect(isPartMissing(entriesOfOneSetlist, 'set-1')).toBe(false);
  });

  it('is false for a read that names no part, and for a list not known in part', () => {
    expect(isPartMissing(entriesOfOneSetlist)).toBe(false);
    expect(isPartMissing(undefined, 'set-1')).toBe(false);
    expect(isPartMissing({ etag: null, rows: [] }, 'set-1')).toBe(false);
    const friends = { etag: null, rows: [], sessionId: 'concert-1' };
    expect(isPartMissing(friends, 'concert-0')).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isReadSince', () => {
  it.each([
    ['nothing was read', undefined, false],
    ['the last read ended before', { fetchStatus: 'idle', dataUpdatedAt: 99 }, false],
    ['a read ended at the same moment', { fetchStatus: 'idle', dataUpdatedAt: 100 }, true],
    ['a read is running', { fetchStatus: 'fetching', dataUpdatedAt: 99 }, true],
    ['a read waits for the network', { fetchStatus: 'paused', dataUpdatedAt: 99 }, true],
  ])('when %s', (_case, state, expected) => {
    expect(isReadSince(state, 100)).toBe(expected);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectNextConcertId', () => {
  const concert = { id: 'concert-1', kind: 'concert', date: '2026-12-25T19:30:00.000Z' };
  const rehearsal = { id: 'rehearsal-1', kind: 'rehearsal', date: '2026-12-25T09:00:00.000Z' };

  it.each([
    ['2026-12-25T22:59:00.000Z', 'concert-1'],
    ['2026-12-25T23:01:00.000Z', null],
  ])('keeps the concert of the day until midnight in Paris: at %s', (now, expected) => {
    expect(selectNextConcertId([rehearsal, concert], new Date(now))).toBe(expected);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isBandListRead', () => {
  const query = { queryKey: bandListKey('songs') };
  it('holds for a list of the band that was just read or written, and nothing else', () => {
    const action = { type: 'success' };
    expect(isBandListRead({ type: 'updated', query, action })).toBe(true);
    expect(isBandListRead({ type: 'updated', query, action: { type: 'fetch' } })).toBe(false);
    expect(isBandListRead({ type: 'updated', query })).toBe(false);
    expect(isBandListRead({ type: 'added', query, action })).toBe(false);
    const other = { queryKey: ['auth', 'session'] };
    expect(isBandListRead({ type: 'updated', query: other, action })).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('judgePresence', () => {
  const whole = { etag: null, rows: [] };
  it.each([
    ['held', whole, true],
    ['gone', whole, false],
    ['out-of-view', { ...whole, sessionId: 'concert-1' }, false],
    ['unknown', { ...whole, onlyOf: ['setlist-1'] }, false],
    ['unknown', undefined, false],
  ])('answers %s', (presence, list, isHeld) => {
    expect(judgePresence(list, isHeld)).toBe(presence);
  });
});

// @FollowsBlueprint test-pure-unit
describe('fillFieldsAddedSince', () => {
  it('gives no source track to a song kept before songs had them', () => {
    expect(fillFieldsAddedSince('songs', { id: 'song-1' })).toEqual({
      id: 'song-1',
      sourceTracks: [],
    });
  });

  it('gives no playlist to a setlist kept before setlists had one', () => {
    expect(fillFieldsAddedSince('setlists', { id: 'setlist-1' })).toEqual({
      id: 'setlist-1',
      spotifyPlaylist: null,
    });
  });

  it('gives no poster key to an announcement kept before announcements had one', () => {
    expect(fillFieldsAddedSince('announcements', { sessionId: 'concert-1' })).toEqual({
      sessionId: 'concert-1',
      posterS3Key: null,
    });
  });

  it('gives each song a list of its own', () => {
    const first = fillFieldsAddedSince<{ sourceTracks?: unknown }>('songs', {});
    const second = fillFieldsAddedSince<{ sourceTracks?: unknown }>('songs', {});
    expect(first.sourceTracks).not.toBe(second.sourceTracks);
  });

  it('leaves a complete song, and a row of any other list, as they are', () => {
    const mashup = { id: 'song-2', sourceTracks: [{ title: 'Thunderstruck' }] };
    expect(fillFieldsAddedSince('songs', mashup)).toBe(mashup);
    const task = { id: 'task-1' };
    expect(fillFieldsAddedSince('tasks', task)).toBe(task);
    expect(fillFieldsAddedSince('handed-over', task)).toBe(task);
  });

  it.each(Object.entries(FIELDS_ADDED_SINCE_KEPT))(
    'gives a row of %s kept before them every field the list gained since',
    (name, added) => {
      expect(fillFieldsAddedSince(name, { id: 'kept' })).toEqual({ ...added(), id: 'kept' });
    },
  );
});

// @FollowsBlueprint test-pure-unit
describe('selectListAnswered', () => {
  const query = { queryKey: bandListKey('songs') };
  const action = { type: 'success' };

  it('names the list the server answered, and none for rows the phone wrote itself', () => {
    expect(selectListAnswered({ type: 'updated', query, action })).toBe('songs');
    const written = { ...action, manual: true };
    expect(selectListAnswered({ type: 'updated', query, action: written })).toBeNull();
    expect(selectListAnswered({ type: 'updated', query, action: { type: 'fetch' } })).toBeNull();
    expect(selectListAnswered({ type: 'updated', query })).toBeNull();
    expect(selectListAnswered({ type: 'added', query, action })).toBeNull();
    const other = { queryKey: ['auth', 'session'] };
    expect(selectListAnswered({ type: 'updated', query: other, action })).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('isListInSync', () => {
  it('holds for a list whose last read succeeded and that nothing made out of date', () => {
    expect(isListInSync({ status: 'success', isInvalidated: false })).toBe(true);
    expect(isListInSync({ status: 'success', isInvalidated: true })).toBe(false);
    expect(isListInSync({ status: 'error', isInvalidated: false })).toBe(false);
    expect(isListInSync(undefined)).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('judgeReadAgain', () => {
  const NONE: ListsAfterChange = { written: null, upToDate: new Set(), inDoubt: new Set() };
  const SONGS_ONLY = new Set(['songs'] as const);
  const songs = bandListKey('songs');

  it.each([
    ['a list the change wrote', songs, { written: 'songs' }, 'band-list'],
    ['a list already up to date', songs, { written: 'songs', upToDate: SONGS_ONLY }, 'none'],
    [
      'a list in doubt, though up to date',
      songs,
      { upToDate: SONGS_ONLY, inDoubt: SONGS_ONLY },
      'band-list',
    ],
    ['a list the change did not write', bandListKey('bars'), { written: 'songs' }, 'none'],
    ['another read the change wrote', ['songs', 'list'], { written: 'songs' }, 'other-read'],
    ['another read the change did not write', ['bars', 'near'], { written: 'songs' }, 'none'],
    ['another read after a change of nothing', ['songs', 'list'], {}, 'none'],
  ] as const)('judges %s', (_what, queryKey, over, expected) => {
    expect(judgeReadAgain(queryKey, { ...NONE, ...over })).toBe(expected);
  });
});
