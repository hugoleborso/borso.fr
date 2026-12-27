import { describe, expect, it } from 'vitest';
import {
  findKnown,
  findRow,
  indexRows,
  keepIfStillThere,
  listStillThere,
  selectKnown,
} from './found-row.utils';

const NAIMA = { id: 'song-1', title: 'Naima' };
const DREAMS = { id: 'song-2', title: 'Dreams' };

// @FollowsBlueprint test-pure-unit
describe('findRow', () => {
  it('tells a row, a row that is gone, and a list nobody read apart', () => {
    const songsById = indexRows([NAIMA, DREAMS]);
    expect(findRow(songsById, 'song-2')).toBe(DREAMS);
    expect(findRow(songsById, 'song-3')).toBe('gone');
    expect(findRow(indexRows<typeof NAIMA>(undefined), 'song-2')).toBe('unread');
  });
});

describe('selectKnown', () => {
  it('keeps a row, and gives nothing for the other two', () => {
    expect(selectKnown(NAIMA)).toBe(NAIMA);
    expect(selectKnown('gone')).toBeUndefined();
    expect(selectKnown('unread')).toBeUndefined();
  });
});

describe('findKnown', () => {
  it('gives the row, or nothing to draw', () => {
    expect(findKnown(indexRows([NAIMA]), 'song-1')).toBe(NAIMA);
    expect(findKnown(indexRows([NAIMA]), 'song-2')).toBeUndefined();
    expect(findKnown(indexRows<typeof NAIMA>(undefined), 'song-1')).toBeUndefined();
  });

  it('finds nothing for a link that points nowhere, whatever the rows are called', () => {
    expect(findKnown({ null: NAIMA }, null)).toBeUndefined();
  });
});

describe('listStillThere', () => {
  it('drops the picks that are gone, and keeps the others in the order they were picked', () => {
    const songsById = indexRows([NAIMA, DREAMS]);
    expect(listStillThere(songsById, ['song-2', 'song-3', 'song-1'])).toEqual(['song-2', 'song-1']);
  });

  it('keeps every pick while the list is unread', () => {
    expect(listStillThere(undefined, ['song-3'])).toEqual(['song-3']);
  });
});

describe('keepIfStillThere', () => {
  it('forgets a choice that is gone alone', () => {
    const songsById = indexRows([NAIMA]);
    expect(keepIfStillThere(songsById, 'song-1')).toBe('song-1');
    expect(keepIfStillThere(songsById, 'song-3')).toBeNull();
    expect(keepIfStillThere(undefined, 'song-3')).toBe('song-3');
  });

  it('leaves no choice as no choice', () => {
    expect(keepIfStillThere(undefined, null)).toBeNull();
    expect(keepIfStillThere(indexRows([NAIMA]), null)).toBeNull();
  });
});
