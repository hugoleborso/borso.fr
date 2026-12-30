import { describe, expect, it } from 'vitest';
import { FIELDS_ADDED_SINCE_KEPT } from './band-lists.core';
import {
  countWaiting,
  fillStoredChange,
  isAnyStillWaiting,
  isWakeDue,
  readStoredChange,
  isMadeAfter,
} from './waiting-changes.core';

const KNOWN = new Set(['songs']);

function store(over: object = {}): string {
  return JSON.stringify({
    id: 'change-1',
    metadata: { madeAt: 5 },
    mutations: [{ collectionId: 'songs' }],
    ...over,
  });
}

// @FollowsBlueprint test-pure-unit
describe('readStoredChange', () => {
  it('reads when a change was made', () => {
    expect(readStoredChange(store(), KNOWN)).toMatchObject({ id: 'change-1', madeAt: 5 });
  });

  it.each([
    ['is no JSON', '{'],
    ['has no date', store({ metadata: {} })],
    ['names a list this version does not know', store({ mutations: [{ collectionId: 'tunes' }] })],
    [
      'names such a list beside one it knows',
      store({ mutations: [{ collectionId: 'songs' }, { collectionId: 'tunes' }] }),
    ],
  ])('cannot read a change that %s', (_case, text) => {
    expect(readStoredChange(text, KNOWN)).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('countWaiting', () => {
  const madeAtById = new Map([
    ['old', 0],
    ['new', 1_500],
  ]);

  it('counts every change offline, and only those that wait for two seconds online', () => {
    expect(countWaiting(madeAtById, { isOnline: false, now: 2_000 })).toBe(2);
    expect(countWaiting(madeAtById, { isOnline: true, now: 2_000 })).toBe(1);
    expect(countWaiting(madeAtById, { isOnline: true, now: 1_999 })).toBe(0);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isWakeDue', () => {
  it('wakes the changes once a cut was seen and the pause is over', () => {
    expect(isWakeDue({ wasCut: true, nextWakeAt: 100 }, 99)).toBe(false);
    expect(isWakeDue({ wasCut: true, nextWakeAt: 100 }, 100)).toBe(true);
    expect(isWakeDue({ wasCut: false, nextWakeAt: 0 }, 100)).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isAnyStillWaiting', () => {
  it('holds while one of the changes is on the disk or in memory', () => {
    const stored = new Map([['stored', 1]]);
    const made = new Map([['made', 2]]);
    expect(isAnyStillWaiting(['left', 'stored'], stored, made)).toBe(true);
    expect(isAnyStillWaiting(['left', 'made'], stored, made)).toBe(true);
    expect(isAnyStillWaiting(['left'], stored, made)).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('fillStoredChange', () => {
  const OLD_SONG = { id: 'song-1', title: 'Zombie' };
  const created = (modified: unknown) => ({
    collectionId: 'songs',
    type: 'insert',
    modified,
    changes: OLD_SONG,
  });

  it('gives no source track to a song created before songs had them, and keeps the rest', () => {
    const text = store({ mutations: [created(OLD_SONG), { collectionId: 'tasks', modified: {} }] });
    expect(JSON.parse(fillStoredChange(text))).toEqual({
      id: 'change-1',
      metadata: { madeAt: 5 },
      mutations: [
        created({ ...OLD_SONG, sourceTracks: [] }),
        { collectionId: 'tasks', modified: {} },
      ],
    });
  });

  it.each(Object.entries(FIELDS_ADDED_SINCE_KEPT))(
    'gives a row of %s changed before them every field the list gained since',
    (collectionId, added) => {
      const text = store({ mutations: [{ collectionId, modified: { id: 'kept' } }] });
      expect(JSON.parse(fillStoredChange(text))).toMatchObject({
        mutations: [{ collectionId, modified: { ...added(), id: 'kept' } }],
      });
    },
  );

  it.each([
    ['is no JSON', '{'],
    ['holds a complete song', store({ mutations: [created({ ...OLD_SONG, sourceTracks: [] })] })],
    ['holds no song', store({ mutations: [{ collectionId: 'tasks', modified: OLD_SONG }] })],
    ['holds a row it cannot read', store({ mutations: [created('encoded')] })],
  ])('returns as it was kept a change that %s', (_case, text) => {
    expect(fillStoredChange(text)).toBe(text);
  });
});

describe('isMadeAfter', () => {
  it.each([
    { number: 3, expected: true },
    { number: 2, expected: false },
    { number: 1, expected: false },
  ])('answers $expected for change $number after change 2', ({ number, expected }) => {
    expect(isMadeAfter(number, 2)).toBe(expected);
  });
});
