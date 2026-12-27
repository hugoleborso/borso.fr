import { describe, expect, it } from 'vitest';
import {
  listPickableConcerts,
  listPickableSetlists,
  listPickableSongIds,
  listPracticeSongIds,
  planPracticeSongsSave,
  poolPickedSongIds,
  togglePickedId,
} from './practice-songs.core';

const PRACTICE = 'practice-1';

function concert(id: string, date: string, venue: string) {
  return { id, kind: 'concert', date, venue };
}

function labelOf(setlist: { readonly name: string }): string {
  return setlist.name === '' ? 'Untitled setlist' : setlist.name;
}

// @FollowsBlueprint test-pure-unit
describe('listPickableConcerts', () => {
  const old = concert('old', '2026-01-10T20:00:00Z', 'Le Petit Bain');
  const recent = concert('recent', '2026-09-10T20:00:00Z', 'La Cigale');
  const coming = concert('coming', '2026-12-01T20:00:00Z', 'Élysée Montmartre');
  const practice = { id: 'p', kind: 'practice', date: '2026-10-01T20:00:00Z', venue: 'Studio' };
  const sessions = [old, practice, coming, recent];

  it('keeps the concerts only, the most recent date first', () => {
    expect(listPickableConcerts(sessions, '', (session) => session.venue)).toEqual([
      coming,
      recent,
      old,
    ]);
  });

  it('matches the search ignoring case, accents and surrounding spaces', () => {
    expect(listPickableConcerts(sessions, '  elysee ', (session) => session.venue)).toEqual([
      coming,
    ]);
    expect(listPickableConcerts(sessions, 'CIGALE', (session) => session.venue)).toEqual([recent]);
    expect(listPickableConcerts(sessions, 'studio', (session) => session.venue)).toEqual([]);
  });
});

describe('listPickableSetlists', () => {
  const unlinked = { id: 'u', name: 'Rappels', songIds: [], sessionIds: [] };
  const ofConcert = { id: 'c', name: 'Élysée set', songIds: [], sessionIds: ['c1'] };
  const unnamed = { id: 'n', name: '', songIds: [], sessionIds: [] };
  const own = { id: 'o', name: 'Practice', songIds: [], sessionIds: [PRACTICE] };
  const setlists = [unlinked, own, ofConcert, unnamed];
  const ORDER = ['u', 'o', 'c', 'n'];

  it('keeps every setlist the practice does not carry, linked to a concert or not, in the given order', () => {
    const order = ['n', 'c', 'o', 'u'];
    expect(listPickableSetlists(setlists, order, PRACTICE, '', labelOf)).toEqual([
      unnamed,
      ofConcert,
      unlinked,
    ]);
  });

  it('matches the search on the shown name ignoring case, accents and surrounding spaces', () => {
    expect(listPickableSetlists(setlists, ORDER, PRACTICE, ' ELYSEE  ', labelOf)).toEqual([
      ofConcert,
    ]);
    expect(listPickableSetlists(setlists, ORDER, PRACTICE, 'untitled', labelOf)).toEqual([unnamed]);
    expect(listPickableSetlists(setlists, ORDER, PRACTICE, 'practice', labelOf)).toEqual([]);
  });
});

describe('poolPickedSongIds', () => {
  const setlists = [
    { id: 'a', songIds: ['s1', 's2'], sessionIds: ['c1'] },
    { id: 'b', songIds: ['s2', 's3'], sessionIds: ['c2', 'c1'] },
    { id: 'c', songIds: ['s4'], sessionIds: ['c3'] },
    { id: 'd', songIds: ['s5', 's1'], sessionIds: [] },
  ];

  it('pools the songs of every setlist of the picked concerts, once each, in order', () => {
    expect(poolPickedSongIds({ concertIds: ['c1'], setlistIds: [] }, setlists)).toEqual([
      's1',
      's2',
      's3',
    ]);
    expect(poolPickedSongIds({ concertIds: ['c3', 'c2'], setlistIds: [] }, setlists)).toEqual([
      's4',
      's2',
      's3',
    ]);
  });

  it('adds the songs of the picked setlists after those of the concerts, once each', () => {
    expect(poolPickedSongIds({ concertIds: [], setlistIds: ['d', 'c'] }, setlists)).toEqual([
      's5',
      's1',
      's4',
    ]);
    expect(poolPickedSongIds({ concertIds: ['c1'], setlistIds: ['d'] }, setlists)).toEqual([
      's1',
      's2',
      's3',
      's5',
    ]);
  });

  it('pools nothing when nothing is picked', () => {
    expect(poolPickedSongIds({ concertIds: [], setlistIds: [] }, setlists)).toEqual([]);
  });
});

describe('listPracticeSongIds', () => {
  it('lists the songs of the practice setlists by setlist then by position, once each', () => {
    const setlists = [
      { id: 'one', songIds: [], sessionIds: [PRACTICE] },
      { id: 'two', songIds: [], sessionIds: [PRACTICE] },
      { id: 'missing', songIds: [], sessionIds: [PRACTICE] },
    ];
    const entriesBySetlistId = {
      one: [
        { id: 'e2', songId: 's2', position: 1 },
        { id: 'e1', songId: 's1', position: 0 },
      ],
      two: [
        { id: 'e3', songId: 's1', position: 0 },
        { id: 'e4', songId: 's3', position: 1 },
      ],
    };
    expect(listPracticeSongIds(setlists, entriesBySetlistId)).toEqual(['s1', 's2', 's3']);
  });
});

describe('listPickableSongIds', () => {
  it('lists the pooled songs, then the practice songs the pool lacks', () => {
    expect(listPickableSongIds(['s1', 's2'], ['s3', 's1'])).toEqual(['s1', 's2', 's3']);
  });
});

describe('togglePickedId', () => {
  it('picks an unpicked identifier at the end and unpicks a picked one', () => {
    expect(togglePickedId(['s1'], 's2')).toEqual(['s1', 's2']);
    expect(togglePickedId(['s1', 's2'], 's1')).toEqual(['s2']);
  });
});

describe('planPracticeSongsSave', () => {
  it('creates the practice setlist when it has none, with every ticked song', () => {
    expect(
      planPracticeSongsSave({
        practiceId: PRACTICE,
        songsById: undefined,
        practiceSetlists: [],
        entriesBySetlistId: {},
        tickedSongIds: ['s1', 's2', 's1'],
      }),
    ).toEqual({
      ownSetlistId: null,
      addSongIds: ['s1', 's2'],
      removedEntries: [],
      unlinkedSetlistIds: [],
    });
  });

  it('adds the newly ticked songs and removes the unticked ones from its own setlists', () => {
    expect(
      planPracticeSongsSave({
        practiceId: PRACTICE,
        songsById: undefined,
        practiceSetlists: [
          { id: 'own', songIds: [], sessionIds: [PRACTICE] },
          { id: 'own-too', songIds: [], sessionIds: [PRACTICE] },
        ],
        entriesBySetlistId: {
          own: [
            { id: 'e1', songId: 's1', position: 0 },
            { id: 'e2', songId: 's2', position: 1 },
          ],
        },
        tickedSongIds: ['s2', 's3'],
      }),
    ).toEqual({
      ownSetlistId: 'own',
      addSongIds: ['s3'],
      removedEntries: [{ setlistId: 'own', entryId: 'e1' }],
      unlinkedSetlistIds: [],
    });
  });

  it('unlinks a setlist the practice shares with another session instead of editing it', () => {
    expect(
      planPracticeSongsSave({
        practiceId: PRACTICE,
        songsById: undefined,
        practiceSetlists: [
          { id: 'shared', songIds: ['s1'], sessionIds: [PRACTICE, 'concert'] },
          { id: 'other', songIds: ['s9'], sessionIds: ['concert'] },
        ],
        entriesBySetlistId: { shared: [{ id: 'e1', songId: 's1', position: 0 }] },
        tickedSongIds: ['s1'],
      }),
    ).toEqual({
      ownSetlistId: null,
      addSongIds: ['s1'],
      removedEntries: [],
      unlinkedSetlistIds: ['shared', 'other'],
    });
  });

  it('adds no ticked song that is gone, and removes nothing in its place', () => {
    const own = {
      practiceId: PRACTICE,
      practiceSetlists: [{ id: 'own', songIds: [], sessionIds: [PRACTICE] }],
      entriesBySetlistId: { own: [{ id: 'e1', songId: 'gone-and-owned', position: 0 }] },
      tickedSongIds: ['gone-and-owned', 'gone', 's1'],
    };
    expect(planPracticeSongsSave({ ...own, songsById: { s1: {} } })).toMatchObject({
      addSongIds: ['s1'],
      removedEntries: [],
    });
    expect(planPracticeSongsSave({ ...own, songsById: undefined })).toMatchObject({
      addSongIds: ['gone', 's1'],
    });
  });
});
