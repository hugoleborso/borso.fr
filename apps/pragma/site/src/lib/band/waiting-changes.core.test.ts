import { describe, expect, it } from 'vitest';
import { countWaiting, readStoredChange } from './waiting-changes.core';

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
