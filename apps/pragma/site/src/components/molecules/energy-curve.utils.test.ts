import { describe, expect, it } from 'vitest';
import {
  arrangeByIds,
  averageEnergy,
  buildEnergyBars,
  projectOrder,
  selectEnergyBarClass,
  selectShownOrder,
} from './energy-curve.utils';

// @FollowsBlueprint test-pure-unit
describe('buildEnergyBars', () => {
  it('reads the entry energy first, then the song energy, then the default level unstored', () => {
    const bars = buildEnergyBars([
      { id: 'a', entryEnergy: 8, songEnergy: 3 },
      { id: 'b', entryEnergy: null, songEnergy: 4 },
      { id: 'c', entryEnergy: null, songEnergy: null },
    ]);
    expect(bars).toEqual([
      { id: 'a', level: 8, isStored: true, heightRatio: 0.8 },
      { id: 'b', level: 4, isStored: true, heightRatio: 0.4 },
      { id: 'c', level: 5, isStored: false, heightRatio: 0.5 },
    ]);
  });
});

describe('averageEnergy', () => {
  it('rounds the mean level to one decimal, and has none for an empty setlist', () => {
    const bars = buildEnergyBars([
      { id: 'a', entryEnergy: 7, songEnergy: null },
      { id: 'b', entryEnergy: 6, songEnergy: null },
      { id: 'c', entryEnergy: 6, songEnergy: null },
    ]);
    expect(averageEnergy(bars)).toBe(6.3);
    expect(averageEnergy([])).toBeNull();
  });
});

describe('projectOrder', () => {
  const ids = ['a', 'b', 'c', 'd'];

  it('moves the lifted row to the place of the row it is over, downwards and upwards', () => {
    expect(projectOrder(ids, 'a', 'c')).toEqual(['b', 'c', 'a', 'd']);
    expect(projectOrder(ids, 'd', 'b')).toEqual(['a', 'd', 'b', 'c']);
  });

  it('keeps the order when the row is over itself, over nothing or not in the list', () => {
    expect(projectOrder(ids, 'b', 'b')).toEqual(ids);
    expect(projectOrder(ids, 'b', null)).toEqual(ids);
    expect(projectOrder(ids, 'z', 'b')).toEqual(ids);
    expect(projectOrder(ids, 'b', 'z')).toEqual(ids);
  });
});

describe('arrangeByIds', () => {
  it('returns the items in the order of the ids, skipping an id with no item', () => {
    const songRows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(arrangeByIds(songRows, ['c', 'x', 'a', 'b']).map((row) => row.id)).toEqual([
      'c',
      'a',
      'b',
    ]);
  });
});

describe('selectShownOrder', () => {
  const dropped = { from: ['a', 'b'], ids: ['b', 'a'] };

  it.each([
    ['the given order when nothing was dropped', null, ['a', 'b'], ['a', 'b']],
    ['the drop until the given order changes', dropped, ['a', 'b'], ['b', 'a']],
    ['the given order once it changed', dropped, ['a', 'c'], ['a', 'c']],
    ['the given order once it lost a row', dropped, ['a'], ['a']],
    ['the given order once it gained a row', dropped, ['a', 'b', 'c'], ['a', 'b', 'c']],
  ])('shows %s', (_name, drop, givenIds, shown) => {
    expect(selectShownOrder(drop, givenIds)).toEqual(shown);
  });
});

describe('selectEnergyBarClass', () => {
  const stored = { id: 'a', level: 7, isStored: true, heightRatio: 0.7 };
  const unset = { id: 'b', level: 5, isStored: false, heightRatio: 0.5 };

  it('draws the lifted bar in the action blue, a stored one in ink and an unset one muted', () => {
    expect(selectEnergyBarClass(stored, 'a')).toBe('bg-accent');
    expect(selectEnergyBarClass(stored, 'b')).toBe('bg-ink-soft');
    expect(selectEnergyBarClass(unset, null)).toBe('bg-rule-strong');
  });
});
