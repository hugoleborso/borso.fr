import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { describe, expect, it } from 'vitest';
import { bandListKey, isListRead, readBandListName, selectNextConcertId } from './band-lists.core';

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
