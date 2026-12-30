import { describe, expect, it } from 'vitest';
import {
  describeRowRead,
  isListIncomplete,
  joinBandLists,
  type ListRead,
  type RowToRead,
  selectRowOfPage,
} from './band-read.core';

const ROW = { id: 'song-1' };
const READ: ListRead = {
  data: { etag: null, rows: [ROW] },
  isLoading: false,
  errorUpdateCount: 0,
  error: null,
};
const UNREAD: ListRead = { ...READ, data: undefined };
const CUT = new Error('cut');

// @FollowsBlueprint test-pure-unit
describe('isListIncomplete', () => {
  const kept = { etag: null, rows: [], onlyOf: ['set-1'] };

  it('holds when the row of the page, or the part asked for, is lacking', () => {
    expect(isListIncomplete({ kept, owners: 'set-1', isRowLacking: false })).toBe(false);
    expect(isListIncomplete({ kept, owners: 'set-1', isRowLacking: true })).toBe(true);
    expect(isListIncomplete({ kept, owners: 'set-2', isRowLacking: false })).toBe(true);
  });
});

// @FollowsBlueprint test-pure-unit
describe('joinBandLists', () => {
  it('gives the rows once every list was read, whatever the last refresh became', () => {
    const refreshFailed = { ...READ, isLoading: true, errorUpdateCount: 3, error: CUT };
    expect(joinBandLists([READ, refreshFailed], [ROW], undefined)).toEqual({
      data: [ROW],
      isLoading: false,
      errorUpdateCount: 0,
      error: null,
    });
  });

  it('tells how the lists that are missing stand', () => {
    const reading = { ...UNREAD, isLoading: true, errorUpdateCount: 1 };
    const failed = { ...UNREAD, errorUpdateCount: 2, error: CUT };
    expect(joinBandLists([READ, reading, failed], [ROW], undefined)).toEqual({
      data: undefined,
      isLoading: true,
      errorUpdateCount: 2,
      error: CUT,
    });
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectRowOfPage', () => {
  it('gives the row a page names, and none before the page has a key', () => {
    expect(selectRowOfPage({ key: 'song-1' })).toEqual({ key: 'song-1' });
    expect(selectRowOfPage({ key: '' })).toBeNull();
    expect(selectRowOfPage(undefined)).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeRowRead', () => {
  function describeRow(over: Partial<RowToRead<typeof ROW>> = {}) {
    return describeRowRead({
      lists: [READ],
      row: undefined,
      ownerId: undefined,
      isLacking: true,
      isOnline: true,
      isReadAgain: true,
      ...over,
    });
  }

  it('gives a row that is there, however the phone stands', () => {
    const { read, isGone } = describeRow({ row: ROW, isReadAgain: false });
    expect(read).toEqual({ data: ROW, isLoading: false, errorUpdateCount: 0, error: null });
    expect(isGone).toBe(false);
  });

  it.each([
    ['its list was never read', { lists: [UNREAD] }, false, false],
    ['the phone saw it leave, with no network', { isLacking: false, isOnline: false }, true, false],
    ['the lists were read again without it', {}, true, false],
    ['the lists are not read again yet', { isReadAgain: false }, false, true],
    ['the phone is offline', { isOnline: false }, false, false],
    [
      'the phone is offline and read nothing',
      { isOnline: false, isReadAgain: false },
      false,
      false,
    ],
    ['a list failed its last read', { lists: [READ, { ...READ, error: CUT }] }, false, false],
    [
      'the phone saw it leave, and the lists are not read again yet',
      { isLacking: false, isReadAgain: false },
      true,
      false,
    ],
  ])('says whether a row is gone or awaited when %s', (_when, over, isGone, isLoading) => {
    const described = describeRow(over);
    expect(described.isGone).toBe(isGone);
    expect(described.read.isLoading).toBe(isLoading);
    expect(described.read.data).toBeUndefined();
  });

  it('is loading while its list is read for the first time', () => {
    expect(describeRow({ lists: [{ ...UNREAD, isLoading: true }] }).read.isLoading).toBe(true);
  });
});
