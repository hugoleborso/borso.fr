import { describe, expect, it } from 'vitest';
import { findSavedText, readChangeRecords } from './kept-records.core';

const RECORD = { key: 'tx:1', memberId: 'anna', sequence: 1, text: '{}' };

// @FollowsBlueprint test-pure-unit
describe('readChangeRecords', () => {
  it('reads the changes of one member and leaves those of another', () => {
    expect(readChangeRecords([RECORD, { ...RECORD, memberId: 'ben' }], 'anna')).toEqual([RECORD]);
  });

  it.each([
    null,
    'text',
    { ...RECORD, key: '' },
    { ...RECORD, sequence: '1' },
    { ...RECORD, text: undefined },
  ])('skips what it cannot read: %j', (record) => {
    expect(readChangeRecords([record], 'anna')).toEqual([]);
  });

  it('never reads a record that names no member', () => {
    expect(readChangeRecords([{ ...RECORD, memberId: '' }], '')).toEqual([]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('findSavedText', () => {
  it('finds the text saved under a key, past what it cannot read', () => {
    const records = [{ key: 'rows' }, { key: 'other', text: 'no' }, { key: 'rows', text: 'yes' }];
    expect(findSavedText(records, 'rows')).toBe('yes');
  });

  it('finds nothing under a key never saved', () => {
    expect(findSavedText([{ key: 'other', text: 'no' }], 'rows')).toBeNull();
  });
});
