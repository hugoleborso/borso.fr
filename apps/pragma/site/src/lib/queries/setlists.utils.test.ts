import { describe, expect, it } from 'vitest';
import {
  appendOptimisticEntry,
  appendOptimisticSongs,
  appendSetlistToCache,
  applyEntryPatch,
  applySessionLinkInCache,
  buildEntryBatch,
  buildRestoredEntry,
  type EntriesCache,
  insertEntryAfter,
  type MinimalSetlistEntry,
  type MinimalSetlistSummary,
  removeEntryById,
  removeSetlistFromCache,
  settleRestoredEntry,
  toWritableLineup,
  renameSetlistInCache,
  reorderEntriesByIds,
  selectSetlistsNotOnSession,
  settleAppendedEntries,
  settleAppendedEntry,
  type SetlistsCache,
  showPlaylistInCache,
  toEntryPatch,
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

// @FollowsBlueprint test-pure-unit
describe('applyEntryPatch', () => {
  it('merges the patch into the matching entry', () => {
    const cache: EntriesCache = {
      entries: [
        makeEntry({ id: 'a', notes: 'before' }),
        makeEntry({ id: 'b', notes: 'untouched' }),
      ],
    };
    const next = applyEntryPatch(cache, 'a', { notes: 'after', energy: 7 });
    expect(next.entries[0]).toMatchObject({ id: 'a', notes: 'after', energy: 7 });
    expect(next.entries[1]).toMatchObject({ id: 'b', notes: 'untouched' });
  });

  it('returns a new cache with no entry changed when the id is missing', () => {
    const cache: EntriesCache = {
      entries: [makeEntry({ id: 'a', notes: 'before' })],
    };
    const next = applyEntryPatch(cache, 'missing', { notes: 'after' });
    expect(next.entries).toEqual(cache.entries);
  });
});

describe('removeEntryById', () => {
  it('filters out the matching entry', () => {
    const cache: EntriesCache = {
      entries: [makeEntry({ id: 'a' }), makeEntry({ id: 'b' })],
    };
    expect(removeEntryById(cache, 'a').entries).toEqual([makeEntry({ id: 'b' })]);
  });

  it('returns the same entries when the id is missing', () => {
    const cache: EntriesCache = { entries: [makeEntry({ id: 'a' })] };
    expect(removeEntryById(cache, 'missing').entries).toEqual([makeEntry({ id: 'a' })]);
  });
});

describe('reorderEntriesByIds', () => {
  it('reorders the cached entries to match the provided id list and rewrites positions', () => {
    const cache: EntriesCache = {
      entries: [
        makeEntry({ id: 'a', position: 0 }),
        makeEntry({ id: 'b', position: 1 }),
        makeEntry({ id: 'c', position: 2 }),
      ],
    };
    const next = reorderEntriesByIds(cache, ['c', 'a', 'b']);
    expect(next.entries.map((entry) => entry.id)).toEqual(['c', 'a', 'b']);
    expect(next.entries.map((entry) => entry.position)).toEqual([0, 1, 2]);
  });

  it('skips ids that are missing from the cache', () => {
    const cache: EntriesCache = {
      entries: [makeEntry({ id: 'a' }), makeEntry({ id: 'b' })],
    };
    const next = reorderEntriesByIds(cache, ['b', 'ghost', 'a']);
    expect(next.entries.map((entry) => entry.id)).toEqual(['b', 'a']);
  });

  it('skips undefined slots in the id list', () => {
    const cache: EntriesCache = { entries: [makeEntry({ id: 'a' })] };
    const sparse: string[] = [];
    sparse[1] = 'a';
    const next = reorderEntriesByIds(cache, sparse);
    expect(next.entries.map((entry) => entry.id)).toEqual(['a']);
  });
});

describe('appendOptimisticEntry', () => {
  it('appends a placeholder entry with the next position', () => {
    const cache: EntriesCache = {
      entries: [makeEntry({ id: 'a', position: 0 })],
    };
    const next = appendOptimisticEntry(cache, { id: 'tmp', songId: 'song-2' });
    expect(next.entries).toHaveLength(2);
    expect(next.entries[1]).toMatchObject({
      id: 'tmp',
      songId: 'song-2',
      position: 1,
      energy: null,
      keyOverride: null,
      capo: null,
      notes: '',
      lineupOverride: null,
    });
  });

  it('uses the provided optional fields when given', () => {
    const cache: EntriesCache = { entries: [] };
    const next = appendOptimisticEntry(cache, {
      id: 'tmp',
      songId: 'song-2',
      energy: 5,
      keyOverride: 'Am',
      capo: 2,
      notes: 'rough',
      lineupOverride: { 'member-1': ['instrument-1'] },
    });
    expect(next.entries[0]).toMatchObject({
      id: 'tmp',
      songId: 'song-2',
      position: 0,
      energy: 5,
      keyOverride: 'Am',
      capo: 2,
      notes: 'rough',
      lineupOverride: { 'member-1': ['instrument-1'] },
    });
  });

  it('lifts a lineup written in the older single-instrument shape into lists', () => {
    const next = appendOptimisticEntry(
      { entries: [] },
      { id: 'tmp', songId: 'song-2', lineupOverride: { 'member-1': 'instrument-1' } },
    );
    expect(next.entries[0]?.lineupOverride).toEqual({ 'member-1': ['instrument-1'] });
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

describe('setlist list cache transforms', () => {
  const first: MinimalSetlistSummary = {
    id: 'a',
    name: 'Set 1',
    status: 'locked',
    songCount: 2,
    songIds: ['song-1', 'song-2'],
    sessionIds: ['concert-1'],
  };
  const second: MinimalSetlistSummary = {
    id: 'b',
    name: 'Set 2',
    status: 'locked',
    songCount: 0,
    songIds: [],
    sessionIds: [],
  };
  const cache: SetlistsCache = { setlists: [first] };

  it('appends a created setlist', () => {
    expect(appendSetlistToCache(cache, second).setlists).toEqual([first, second]);
  });

  it('appends nothing when the setlist is already listed, wherever it sits', () => {
    const twoDeep: SetlistsCache = { setlists: [second, first] };
    expect(appendSetlistToCache(twoDeep, first)).toBe(twoDeep);
  });

  it('removes a deleted setlist', () => {
    expect(removeSetlistFromCache(cache, 'a').setlists).toEqual([]);
  });

  it('leaves the list alone when the deleted setlist is not in it', () => {
    expect(removeSetlistFromCache(cache, 'z').setlists).toEqual([first]);
  });

  it('renames one setlist and only that one', () => {
    const renamed = renameSetlistInCache({ setlists: [first, second] }, 'a', 'Rappel');
    expect(renamed.setlists.map((setlist) => setlist.name)).toEqual(['Rappel', 'Set 2']);
  });

  it('shows the playlist on one setlist and only that one', () => {
    const playlist = { id: 'p1', accountId: 'account-hugo', exportedAt: '2026-12-26T10:00:00Z' };
    const shown = showPlaylistInCache({ setlists: [first, second] }, 'a', playlist);
    expect(shown.setlists).toStrictEqual([{ ...first, spotifyPlaylist: playlist }, second]);
  });

  it('records a session that now carries the setlist', () => {
    const linked = applySessionLinkInCache(cache, 'a', 'practice-1', true);
    expect(linked.setlists[0]?.sessionIds).toEqual(['concert-1', 'practice-1']);
  });

  it('records the same session once, however many times it is linked', () => {
    const linked = applySessionLinkInCache(cache, 'a', 'concert-1', true);
    expect(linked.setlists[0]?.sessionIds).toEqual(['concert-1']);
  });

  it('records a session that no longer carries the setlist', () => {
    const unlinked = applySessionLinkInCache(cache, 'a', 'concert-1', false);
    expect(unlinked.setlists[0]?.sessionIds).toEqual([]);
  });

  it('leaves the other setlists untouched when a link changes', () => {
    const linked = applySessionLinkInCache({ setlists: [first, second] }, 'b', 'concert-1', true);
    expect(linked.setlists[0]).toBe(first);
  });
});

describe('selectSetlistsNotOnSession', () => {
  const attached: MinimalSetlistSummary = {
    id: 'a',
    name: '',
    status: 'locked',
    songCount: 0,
    songIds: [],
    sessionIds: ['concert-1'],
  };
  const loose: MinimalSetlistSummary = {
    id: 'b',
    name: '',
    status: 'locked',
    songCount: 0,
    songIds: [],
    sessionIds: [],
  };

  it('offers only the setlists the session does not carry', () => {
    expect(selectSetlistsNotOnSession([attached, loose], 'concert-1')).toEqual([loose]);
  });
});

describe('settleAppendedEntry', () => {
  const persisted: MinimalSetlistEntry = {
    id: 'entry-a',
    songId: 'song-a',
    position: 0,
    energy: null,
    keyOverride: null,
    capo: null,
    notes: '',
    lineupOverride: null,
  };
  const temporary: MinimalSetlistEntry = { ...persisted, id: 'temporary-1', position: 1 };

  it('takes the identifier and the position the server answered with', () => {
    const settled = settleAppendedEntry({ entries: [persisted, temporary] }, 'temporary-1', {
      id: 'entry-b',
      position: 7,
    });

    expect(settled.entries[1]).toStrictEqual({ ...temporary, id: 'entry-b', position: 7 });
  });

  it('leaves the entries that were already settled untouched', () => {
    const settled = settleAppendedEntry({ entries: [persisted] }, 'temporary-1', {
      id: 'entry-b',
      position: 7,
    });

    expect(settled.entries).toStrictEqual([persisted]);
  });
});

describe('appendOptimisticSongs', () => {
  it('appends one placeholder per song, in the order given, after the existing entries', () => {
    const cache = {
      entries: [
        {
          id: 'entry-1',
          songId: 'song-1',
          position: 0,
          energy: 4,
          keyOverride: null,
          capo: null,
          notes: '',
          lineupOverride: null,
        },
      ],
    };
    const next = appendOptimisticSongs(cache, [
      { temporaryId: 'temporary-a', songId: 'song-3' },
      { temporaryId: 'temporary-b', songId: 'song-2' },
    ]);
    expect(next.entries.map((entry) => [entry.id, entry.songId, entry.position])).toEqual([
      ['entry-1', 'song-1', 0],
      ['temporary-a', 'song-3', 1],
      ['temporary-b', 'song-2', 2],
    ]);
    expect(next.entries[1]?.energy).toBeNull();
  });
});

function placeholder(id: string, position: number): MinimalSetlistEntry {
  return {
    id,
    songId: `song-of-${id}`,
    position,
    energy: null,
    keyOverride: null,
    capo: null,
    notes: '',
    lineupOverride: null,
  };
}

describe('settleAppendedEntries', () => {
  it('swaps each temporary id for the id and position the server gave, by pick order', () => {
    const settled = settleAppendedEntries(
      { entries: [placeholder('temporary-a', 0), placeholder('temporary-b', 1)] },
      ['temporary-a', 'temporary-b'],
      [
        { id: 'entry-a', position: 4 },
        { id: 'entry-b', position: 5 },
      ],
    );
    expect(settled.entries.map((entry) => [entry.id, entry.position])).toEqual([
      ['entry-a', 4],
      ['entry-b', 5],
    ]);
  });

  it('leaves a temporary row alone when the response carries fewer rows than were sent', () => {
    const settled = settleAppendedEntries(
      { entries: [placeholder('temporary-a', 0), placeholder('temporary-b', 1)] },
      ['temporary-a', 'temporary-b'],
      [{ id: 'entry-a', position: 0 }],
    );
    expect(settled.entries.map((entry) => entry.id)).toEqual(['entry-a', 'temporary-b']);
  });
});

describe('insertEntryAfter', () => {
  it('puts the entry back after the ones it followed and renumbers every position', () => {
    const cache: EntriesCache = {
      entries: [makeEntry({ id: 'a', position: 0 }), makeEntry({ id: 'c', position: 1 })],
    };
    const restored = makeEntry({ id: 'b', position: 7, notes: 'slow down' });
    const restoredCache = insertEntryAfter(cache, restored, ['a']);
    expect(restoredCache.entries.map((entry) => [entry.id, entry.position])).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
    expect(restoredCache.entries[1]?.notes).toBe('slow down');
  });

  it('does not duplicate an entry the cache already holds', () => {
    const cache: EntriesCache = { entries: [makeEntry({ id: 'a' }), makeEntry({ id: 'b' })] };
    const restoredCache = insertEntryAfter(cache, makeEntry({ id: 'b' }), []);
    expect(restoredCache.entries.map((entry) => entry.id)).toEqual(['b', 'a']);
  });
});

describe('settleRestoredEntry', () => {
  it('takes the stored entry in at the place it has now', () => {
    const cache: EntriesCache = {
      entries: [makeEntry({ id: 'b', position: 0 }), makeEntry({ id: 'c', position: 1 })],
    };
    const stored = makeEntry({ id: 'b', position: 1, notes: 'kept' });
    const settledCache = settleRestoredEntry(cache, 'b', stored);
    expect(settledCache.entries.map(({ id, position, notes }) => [id, position, notes])).toEqual([
      ['b', 0, 'kept'],
      ['c', 1, ''],
    ]);
  });

  it('leaves out an entry removed again since', () => {
    const cache: EntriesCache = { entries: [makeEntry({ id: 'a' })] };
    expect(settleRestoredEntry(cache, 'b', makeEntry({ id: 'b' }))).toEqual(cache);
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

describe('buildEntryBatch', () => {
  it('sends each song beside the identifier its entry already has on the phone', () => {
    const appends = [
      { songId: 'song-1', temporaryId: 'entry-1' },
      { songId: 'song-2', temporaryId: 'entry-2' },
    ];
    expect(buildEntryBatch(appends)).toEqual({
      songIds: ['song-1', 'song-2'],
      entryIds: ['entry-1', 'entry-2'],
    });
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
