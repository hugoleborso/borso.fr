import { describe, expect, it } from 'vitest';
import type { PracticeCurrentView } from './practice-mode.core';
import { describePracticeReads, selectSongToPractise } from './practice-page.core';

// @FollowsBlueprint test-pure-unit
describe('describePracticeReads', () => {
  const read = { session: 'read', setlists: 'read', entries: 'read' } as const;

  it.each([
    ['everything is read', read, false, 'read'],
    ['the session loads', { ...read, session: 'loading' }, true, 'read'],
    ['the setlists load', { ...read, setlists: 'loading' }, true, 'loading'],
    ['the songs of the setlists load', { ...read, entries: 'loading' }, true, 'loading'],
    [
      'the setlists were not read',
      { ...read, setlists: 'unread', entries: 'loading' },
      false,
      'unread',
    ],
    ['the songs of the setlists were not read', { ...read, entries: 'unread' }, false, 'unread'],
  ] as const)('when %s', (_when, reads, isLoading, songsOutcome) => {
    expect(describePracticeReads(reads)).toEqual({ isLoading, songsOutcome });
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectSongToPractise', () => {
  const current: PracticeCurrentView = {
    entry: {
      id: 'entry-1',
      songId: 'song-1',
      keyOverride: null,
      capo: null,
      notes: '',
      lineupOverride: null,
    },
    setlistId: 'set-1',
    title: 'Creep',
    artist: 'Radiohead',
    deezerAlbumId: null,
    sourceTracks: [],
    keyLabel: null,
    lineup: null,
    transitionNote: '',
  };

  it('gives the current song only when practice is offered and its songs are read', () => {
    const offer = { isOffered: true, songsOutcome: 'read' } as const;
    expect(selectSongToPractise(current, offer)).toBe(current);
    expect(selectSongToPractise(null, offer)).toBeNull();
    expect(selectSongToPractise(current, { ...offer, isOffered: false })).toBeNull();
    expect(selectSongToPractise(current, { ...offer, songsOutcome: 'unread' })).toBeNull();
  });
});
