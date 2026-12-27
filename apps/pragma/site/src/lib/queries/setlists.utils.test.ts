import { describe, expect, it } from 'vitest';
import type { BandRow } from '../band/band-lists.setup';
import {
  buildPlainEntry,
  buildRestoredEntry,
  describeItemsSeen,
  groupEntriesBySetlist,
  linkToSession,
  type MinimalSetlistEntry,
  selectNextSessionPlace,
  selectSetlistsNotOnSession,
  selectSetlistsOfSession,
  summarizeSetlists,
  toEntryPatch,
  toWritableLineup,
  unlinkFromSession,
} from './setlists.utils';

function makeEntry(overrides: Partial<MinimalSetlistEntry>): MinimalSetlistEntry {
  return {
    id: 'entry-1',
    songId: 'song-1',
    position: 0,
    energy: null,
    keyOverride: null,
    capo: null,
    notes: '',
    lineupOverride: null,
    ...overrides,
  };
}

function makeSetlist(id: string, places: Record<string, number> = {}): BandRow<'setlists'> {
  const sessionPlaces = Object.entries(places).map(([sessionId, position]) => ({
    sessionId,
    position,
  }));
  return {
    id,
    name: '',
    kind: 'manual',
    status: 'locked',
    songCount: 1,
    songIds: ['listed'],
    sessionIds: Object.keys(places),
    targetSongCount: null,
    spotifyPlaylist: null,
    sessionPlaces,
  };
}

// @FollowsBlueprint test-pure-unit
describe('buildPlainEntry', () => {
  it('gives a song that joins a setlist no setting of its own', () => {
    const named = { id: 'entry-1', setlistId: 'a', songId: 'song-1', position: 3 };
    expect(buildPlainEntry(named)).toStrictEqual({ ...makeEntry({ position: 3 }), setlistId: 'a' });
  });
});

describe('summarizeSetlists', () => {
  it('counts the songs the phone holds, those not sent yet included', () => {
    const heldEntries = [
      { setlistId: 'a', songId: 'song-2' },
      { setlistId: 'b', songId: 'song-3' },
      { setlistId: 'a', songId: 'song-1' },
    ];
    expect(
      summarizeSetlists([makeSetlist('a'), makeSetlist('empty')], heldEntries).map(
        ({ songIds, songCount }) => ({ songIds, songCount }),
      ),
    ).toEqual([
      { songIds: ['song-2', 'song-1'], songCount: 2 },
      { songIds: [], songCount: 0 },
    ]);
  });

  it('keeps the count of the server while the entries of the band were not read', () => {
    expect(summarizeSetlists([makeSetlist('a')], undefined)).toEqual([makeSetlist('a')]);
  });
});

describe('the place of a setlist in a session', () => {
  const setlists = [makeSetlist('late', { gig: 4 }), makeSetlist('early', { gig: 1, other: 7 })];

  it('lists the setlists of one session in their order', () => {
    expect(selectSetlistsOfSession(setlists, 'gig').map(({ id }) => id)).toEqual(['early', 'late']);
    expect(selectSetlistsOfSession(setlists, 'none')).toEqual([]);
  });

  it('puts a new setlist after the last one, and first in a session that has none', () => {
    expect(selectNextSessionPlace(setlists, 'gig')).toEqual({ sessionId: 'gig', position: 5 });
    expect(selectNextSessionPlace(setlists, 'none')).toEqual({ sessionId: 'none', position: 0 });
  });

  it('links a setlist to a session once, and unlinks it from that one only', () => {
    const linked = linkToSession(makeSetlist('a', { other: 0 }), { sessionId: 'gig', position: 5 });
    expect(linked).toEqual({
      sessionIds: ['other', 'gig'],
      sessionPlaces: [
        { sessionId: 'other', position: 0 },
        { sessionId: 'gig', position: 5 },
      ],
    });
    expect(linkToSession(linked, { sessionId: 'gig', position: 9 })).toBe(linked);
    expect(unlinkFromSession(linked, 'other')).toEqual({
      sessionIds: ['gig'],
      sessionPlaces: [{ sessionId: 'gig', position: 5 }],
    });
  });

  it('offers only the setlists the session does not carry', () => {
    expect(selectSetlistsNotOnSession(setlists, 'other').map(({ id }) => id)).toEqual(['late']);
  });
});

describe('groupEntriesBySetlist', () => {
  it('gives each setlist its own entries, in the order given', () => {
    const [first, second, third] = ['a', 'b', 'a'].map((setlistId, position) => ({
      setlistId,
      position,
    }));
    expect(groupEntriesBySetlist([first, second, third].flatMap((row) => row ?? []))).toEqual({
      a: [first, third],
      b: [second],
    });
  });
});

describe('toEntryPatch', () => {
  it('passes a patch without a lineup through untouched', () => {
    expect(toEntryPatch({ energy: 4, notes: 'x' })).toEqual({ energy: 4, notes: 'x' });
  });

  it('normalises the lineup a mutation carries', () => {
    expect(toEntryPatch({ lineupOverride: { 'member-1': 'instrument-1' } })).toEqual({
      lineupOverride: { 'member-1': ['instrument-1'] },
    });
  });

  it('keeps a cleared override as cleared', () => {
    expect(toEntryPatch({ lineupOverride: null })).toEqual({ lineupOverride: null });
  });
});

describe('toWritableLineup', () => {
  it('copies each member instruments into a writable list', () => {
    expect(toWritableLineup({ member: ['guitar', 'voice'] })).toEqual({
      member: ['guitar', 'voice'],
    });
  });

  it('keeps an absent lineup absent', () => {
    expect(toWritableLineup(null)).toBeNull();
  });
});

describe('buildRestoredEntry', () => {
  it('sends the whole entry and its place, under the identifier it had', () => {
    const entry = makeEntry({ capo: 2, notes: 'Slow', lineupOverride: { m1: ['guitar'] } });
    expect(buildRestoredEntry(entry, ['a', 'p'])).toEqual({
      id: 'entry-1',
      songId: 'song-1',
      energy: entry.energy,
      keyOverride: entry.keyOverride,
      capo: 2,
      notes: 'Slow',
      lineupOverride: { m1: ['guitar'] },
      precedingIds: ['a', 'p'],
    });
  });
});

describe('describeItemsSeen', () => {
  it('names each song and break of one setlist in its running order, with what a member can change', () => {
    const opener = { ...makeEntry({ notes: 'Slow' }), setlistId: 'a' };
    const closer = {
      ...makeEntry({ id: 'entry-2', songId: 'song-2', position: 2 }),
      setlistId: 'a',
    };
    const pause = { id: 'break-1', setlistId: 'a', position: 1, label: 'Bar', songsBefore: 1 };
    const rows = {
      entries: [closer, opener, { ...opener, id: 'entry-3', setlistId: 'b' }],
      breaks: [{ ...pause, id: 'break-2', setlistId: 'b' }, pause],
    };
    const plain = { energy: null, keyOverride: null, capo: null, lineupOverride: null };
    expect(describeItemsSeen('a', rows)).toStrictEqual([
      { id: 'entry-1', songId: 'song-1', ...plain, notes: 'Slow' },
      { id: 'break-1', label: 'Bar' },
      { id: 'entry-2', songId: 'song-2', ...plain, notes: '' },
    ]);
  });
});
