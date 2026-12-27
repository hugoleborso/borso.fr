import { describe, expect, it } from 'vitest';
import {
  attachTransitionComments,
  type CatalogueSong,
  describeSetlist,
  listCreationOnlyIssues,
  listNamedCandidates,
  matchEntryReference,
  nameSongs,
  type OrderedEntry,
  planEntryOrder,
  projectEntriesForTool,
  projectSetlistsWithEntries,
  selectBreakToolAction,
} from './setlist-tool.core';

const NAMES = {
  members: [
    { id: 'member-hugo', name: 'Hugo' },
    { id: 'member-lea', name: 'Léa' },
  ],
  instruments: [
    { id: 'instrument-drums', name: 'Batterie' },
    { id: 'instrument-guitar', name: 'Guitare' },
  ],
};
const SONGS: readonly CatalogueSong[] = [
  { id: 'song-creep', title: 'Creep', defaultLineup: { 'member-hugo': ['instrument-drums'] } },
  { id: 'song-army', title: 'Seven Nation Army', defaultLineup: {} },
];

function buildEntry(overrides: Partial<OrderedEntry>): OrderedEntry {
  return {
    id: 'entry-1',
    setlistId: 'setlist-1',
    songId: 'song-creep',
    position: 0,
    lineupOverride: null,
    energy: null,
    keyOverride: null,
    capo: null,
    notes: '',
    ...overrides,
  };
}

const CREEP_ENTRY = buildEntry({});
const ARMY_ENTRY = buildEntry({
  id: 'entry-2',
  songId: 'song-army',
  position: 1,
  lineupOverride: { 'member-lea': ['instrument-guitar'] },
  keyOverride: 'D',
  capo: 2,
  energy: 4,
  notes: 'Loud',
});

// @FollowsBlueprint test-pure-unit
describe('listNamedCandidates', () => {
  it('labels each setlist with its name', () => {
    expect(listNamedCandidates([{ id: 'setlist-1', name: 'Saturday' }])).toEqual([
      { id: 'setlist-1', label: 'Saturday' },
    ]);
  });
});

describe('describeSetlist', () => {
  it('names a setlist with its state', () => {
    expect(describeSetlist({ id: 'setlist-1', name: 'Saturday', status: 'locked' })).toEqual({
      id: 'setlist-1',
      name: 'Saturday',
      status: 'locked',
    });
    expect(describeSetlist({ id: 'setlist-1', name: 'Saturday', status: 'voting' }).status).toBe(
      'voting',
    );
  });
});

describe('projectEntriesForTool', () => {
  it('orders the entries, numbers them from one, and names each song and who plays what', () => {
    expect(projectEntriesForTool([ARMY_ENTRY, CREEP_ENTRY], SONGS, NAMES)).toEqual([
      {
        entryId: 'entry-1',
        position: 1,
        songId: 'song-creep',
        title: 'Creep',
        energy: null,
        key: null,
        capo: null,
        notes: '',
        lineup: { Hugo: 'Batterie' },
        lineupOverride: null,
      },
      {
        entryId: 'entry-2',
        position: 2,
        songId: 'song-army',
        title: 'Seven Nation Army',
        energy: 4,
        key: 'D',
        capo: 2,
        notes: 'Loud',
        lineup: { Léa: 'Guitare' },
        lineupOverride: { Léa: 'Guitare' },
      },
    ]);
  });

  it('numbers the songs one after another when a break leaves a gap in the positions', () => {
    const afterBreak = { ...ARMY_ENTRY, position: 2 };
    const projected = projectEntriesForTool([afterBreak, CREEP_ENTRY], SONGS, NAMES);
    expect(projected.map((entry) => entry.position)).toEqual([1, 2]);
  });

  it('keeps the id of a song that is no longer in the catalogue', () => {
    const [entry] = projectEntriesForTool([buildEntry({ songId: 'song-gone' })], SONGS, NAMES);
    expect(entry).toMatchObject({ title: 'song-gone', lineup: {} });
  });
});

describe('projectSetlistsWithEntries', () => {
  it('gives each setlist only its own entries', () => {
    const otherEntry = buildEntry({ id: 'entry-3', setlistId: 'setlist-2' });
    expect(
      projectSetlistsWithEntries(
        [
          { id: 'setlist-1', name: 'Saturday', status: 'locked' },
          { id: 'setlist-2', name: 'Encore', status: 'voting' },
        ],
        [CREEP_ENTRY, otherEntry],
        SONGS,
        NAMES,
      ).map((setlist) => [
        setlist.name,
        setlist.status,
        setlist.entries.map((entry) => entry.entryId),
      ]),
    ).toEqual([
      ['Saturday', 'locked', ['entry-1']],
      ['Encore', 'voting', ['entry-3']],
    ]);
  });
});

describe('matchEntryReference', () => {
  it('finds an entry by its own id, by its song id, or by the song title', () => {
    const setlistEntries = [CREEP_ENTRY, ARMY_ENTRY];
    expect(matchEntryReference(setlistEntries, SONGS, 'entry-2')).toEqual({
      kind: 'found',
      id: 'entry-2',
    });
    expect(matchEntryReference(setlistEntries, SONGS, 'song-army')).toEqual({
      kind: 'found',
      id: 'entry-2',
    });
    expect(matchEntryReference(setlistEntries, SONGS, 'creep')).toEqual({
      kind: 'found',
      id: 'entry-1',
    });
    expect(matchEntryReference(setlistEntries, SONGS, 'Karma')).toEqual({ kind: 'missing' });
  });

  it('numbers the candidates by song order, whatever the stored positions and their gaps', () => {
    const encore = buildEntry({ id: 'entry-9', position: 4 });
    expect(matchEntryReference([encore, CREEP_ENTRY], SONGS, 'Creep')).toEqual({
      kind: 'ambiguous',
      candidates: [
        { id: 'entry-1', label: 'Creep', hint: '#1' },
        { id: 'entry-9', label: 'Creep', hint: '#2' },
      ],
    });
  });

  it('lists both entries of a song played twice', () => {
    const encore = buildEntry({ id: 'entry-9', position: 4 });
    const candidates = [
      { id: 'entry-1', label: 'Creep', hint: '#1' },
      { id: 'entry-9', label: 'Creep', hint: '#2' },
    ];
    expect(matchEntryReference([CREEP_ENTRY, encore], SONGS, 'song-creep')).toEqual({
      kind: 'ambiguous',
      candidates,
    });
    expect(matchEntryReference([CREEP_ENTRY, encore], SONGS, 'Creep')).toEqual({
      kind: 'ambiguous',
      candidates,
    });
  });
});

describe('planEntryOrder', () => {
  const current = ['a', 'b', 'c', 'd'];

  it('answers nothing when no way of reordering was given', () => {
    expect(planEntryOrder(current, { kind: 'none' })).toBeNull();
  });

  it('takes a whole order as given', () => {
    expect(planEntryOrder(current, { kind: 'order', entryIds: ['d', 'c'] })).toEqual(['d', 'c']);
  });

  it('moves one entry to a position counted from one', () => {
    expect(planEntryOrder(current, { kind: 'move', entryId: 'd', position: 1 })).toEqual([
      'd',
      'a',
      'b',
      'c',
    ]);
    expect(planEntryOrder(current, { kind: 'move', entryId: 'a', position: 3 })).toEqual([
      'b',
      'c',
      'a',
      'd',
    ]);
  });

  it('keeps a position past either end inside the setlist', () => {
    expect(planEntryOrder(current, { kind: 'move', entryId: 'b', position: 9 })).toEqual([
      'a',
      'c',
      'd',
      'b',
    ]);
    expect(planEntryOrder(current, { kind: 'move', entryId: 'c', position: 0 })).toEqual([
      'c',
      'a',
      'b',
      'd',
    ]);
  });

  it('swaps two entries and leaves the others in place', () => {
    expect(planEntryOrder(current, { kind: 'swap', entryIds: ['b', 'd'] })).toEqual([
      'a',
      'd',
      'c',
      'b',
    ]);
  });
});

describe('nameSongs', () => {
  it('names each song, keeping the id of one that is gone', () => {
    expect(nameSongs(['song-army', 'song-gone'], SONGS)).toEqual([
      'Seven Nation Army',
      'song-gone',
    ]);
  });
});

describe('attachTransitionComments', () => {
  const creepThenArmy = projectEntriesForTool([CREEP_ENTRY, ARMY_ENTRY], SONGS, NAMES);

  it('gives an entry the comment on going from its song into the next one', () => {
    const [creep, army] = attachTransitionComments(creepThenArmy, [
      { songAId: 'song-creep', songBId: 'song-army', comment: 'Straight in.' },
      { songAId: 'song-army', songBId: 'song-creep', comment: 'The other way round.' },
    ]);
    expect(creep).toMatchObject({ songId: 'song-creep', transitionComment: 'Straight in.' });
    expect(army).not.toHaveProperty('transitionComment');
  });

  it('leaves every entry as it was when no comment matches a consecutive pair', () => {
    expect(
      attachTransitionComments(creepThenArmy, [
        { songAId: 'song-army', songBId: 'song-creep', comment: 'The other way round.' },
      ]),
    ).toStrictEqual(creepThenArmy);
  });
});

describe('listCreationOnlyIssues', () => {
  it('names each field given that only a new setlist takes', () => {
    expect(listCreationOnlyIssues({ session: 'next', songs: undefined })).toEqual([
      { path: ['session'], message: 'only when creating; use link_setlist or add_setlist_entries' },
    ]);
  });

  it('finds nothing when neither field is given', () => {
    expect(listCreationOnlyIssues({})).toEqual([]);
  });
});

describe('selectBreakToolAction', () => {
  it('adds a break after the named entry, unnamed unless a label is given', () => {
    expect(selectBreakToolAction({ after: 'Creep' })).toEqual({
      kind: 'add',
      after: 'Creep',
      label: '',
    });
    expect(selectBreakToolAction({ after: 'Creep', label: 'Intermission' })).toEqual({
      kind: 'add',
      after: 'Creep',
      label: 'Intermission',
    });
  });

  it('renames or removes the break it names', () => {
    expect(selectBreakToolAction({ break: 'b', label: 'Beer' })).toEqual({
      kind: 'rename',
      breakId: 'b',
      label: 'Beer',
    });
    expect(selectBreakToolAction({ break: 'b', remove: true })).toEqual({
      kind: 'remove',
      breakId: 'b',
    });
    expect(selectBreakToolAction({ break: 'b', remove: true, label: 'x' })).toEqual({
      kind: 'remove',
      breakId: 'b',
    });
  });

  it('refuses a request that names nothing to do or two things at once', () => {
    expect(selectBreakToolAction({})).toEqual({ kind: 'invalid' });
    expect(selectBreakToolAction({ after: 'Creep', remove: true })).toEqual({ kind: 'invalid' });
    expect(selectBreakToolAction({ break: 'b', after: 'Creep' })).toEqual({ kind: 'invalid' });
    expect(selectBreakToolAction({ break: 'b', after: 'Creep', label: 'x' })).toEqual({
      kind: 'invalid',
    });
    expect(selectBreakToolAction({ break: 'b' })).toEqual({ kind: 'invalid' });
    expect(selectBreakToolAction({ break: 'b', remove: false })).toEqual({ kind: 'invalid' });
  });
});
