import { describe, expect, it } from 'vitest';
import { ApiError } from './api.client';
import { isRecordGone, selectMissingRecordReason } from './missing-record.utils';

describe('isRecordGone', () => {
  const listed = [{ id: 'member-1' }, { id: 'member-2' }];

  it('finds gone a record that a loaded list does not hold', () => {
    expect(isRecordGone(listed, 'member-3')).toBe(true);
  });

  it('keeps a record the list holds, wherever it stands', () => {
    expect(isRecordGone(listed, 'member-2')).toBe(false);
  });

  it('finds nothing gone when no record is named', () => {
    expect(isRecordGone(listed, '')).toBe(false);
  });

  it('finds nothing gone before the list is loaded', () => {
    expect(isRecordGone([], 'member-3')).toBe(false);
  });
});

describe('selectMissingRecordReason', () => {
  it('reads a 404 as a record that is gone', () => {
    expect(selectMissingRecordReason(new ApiError(404, 'song 404', null))).toBe('not-found');
  });

  it('reads any other API status as a failed read', () => {
    expect(selectMissingRecordReason(new ApiError(500, 'song 500', null))).toBe('load-failed');
  });

  it('reads a non-API failure as a failed read', () => {
    expect(selectMissingRecordReason(new TypeError('offline'))).toBe('load-failed');
  });

  it('reads the absence of an error as a failed read', () => {
    expect(selectMissingRecordReason(null)).toBe('load-failed');
  });
});
