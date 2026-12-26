import { describe, expect, it } from 'vitest';
import { planPracticeSetlist, selectErrors, selectOwnSetlistId } from './practice-setlist.core';

const PLAN = {
  ownSetlistId: null,
  addSongIds: ['s1', 's2'],
  removedEntries: [],
  unlinkedSetlistIds: [],
};
const FIRST_SONGS = { id: 'new', practiceId: 'practice-1', setlistName: 'Practice', plan: PLAN };
const MORE_SONGS = { ...FIRST_SONGS, plan: { ...PLAN, ownSetlistId: 'own' } };
const NO_SONG = { ...FIRST_SONGS, plan: { ...PLAN, addSongIds: [] } };

// @FollowsBlueprint test-pure-unit
describe('selectOwnSetlistId', () => {
  it('keeps the setlist the practice has, and none when no song is added', () => {
    expect(selectOwnSetlistId(MORE_SONGS)).toBe('own');
    expect(selectOwnSetlistId(FIRST_SONGS)).toBe('new');
    expect(selectOwnSetlistId(NO_SONG)).toBeNull();
  });
});

describe('planPracticeSetlist', () => {
  it('makes a setlist for the first songs of a practice', () => {
    expect(planPracticeSetlist(FIRST_SONGS)).toEqual({
      newSetlists: [{ id: 'new', name: 'Practice', sessionId: 'practice-1' }],
      songs: [{ id: 'new', setlistId: 'new', songIds: ['s1', 's2'] }],
    });
  });

  it('adds the next songs to the setlist the practice has', () => {
    expect(planPracticeSetlist(MORE_SONGS)).toEqual({
      newSetlists: [],
      songs: [{ id: 'new', setlistId: 'own', songIds: ['s1', 's2'] }],
    });
  });

  it('makes nothing when no song is added', () => {
    const withSetlist = { ...NO_SONG, plan: { ...NO_SONG.plan, ownSetlistId: 'own' } };
    expect(planPracticeSetlist(NO_SONG)).toEqual({ newSetlists: [], songs: [] });
    expect(planPracticeSetlist(withSetlist)).toEqual({ newSetlists: [], songs: [] });
  });
});

describe('selectErrors', () => {
  it('keeps the reasons of the steps that failed, in order', () => {
    const first = new Error('first');
    const second = new Error('second');
    expect(
      selectErrors([
        { status: 'rejected', reason: first },
        { status: 'fulfilled', value: null },
        { status: 'rejected', reason: second },
      ]),
    ).toEqual([first, second]);
  });

  it('makes an error of a reason that is none', () => {
    expect(selectErrors([{ status: 'rejected', reason: 'gone' }])).toEqual([new Error('gone')]);
  });
});
