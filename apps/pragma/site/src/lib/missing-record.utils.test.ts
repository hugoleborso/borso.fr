import { describe, expect, it } from 'vitest';
import { ApiError } from './api.client';
import { isListedRecordGone, isRecordGone, sayWhenGone } from './missing-record.utils';

describe('isListedRecordGone', () => {
  const listed = [{ id: 'member-1' }, { id: 'member-2' }];

  it('finds gone a record that a loaded list does not hold', () => {
    expect(isListedRecordGone(listed, 'member-3')).toBe(true);
  });

  it('keeps a record the list holds, wherever it stands', () => {
    expect(isListedRecordGone(listed, 'member-2')).toBe(false);
  });

  it('finds nothing gone when no record is named', () => {
    expect(isListedRecordGone(listed, '')).toBe(false);
  });

  it('finds nothing gone before the list is loaded', () => {
    expect(isListedRecordGone([], 'member-3')).toBe(false);
  });
});

describe('isRecordGone', () => {
  it('reads a 404 as a record that is gone', () => {
    expect(isRecordGone(new ApiError(404, 'song 404', null))).toBe(true);
  });

  it.each([
    ['any other API status', new ApiError(500, 'song 500', null)],
    ['a non-API failure', new TypeError('offline')],
    ['the absence of an error', null],
  ])('leaves %s to the failure notice', (_case, error) => {
    expect(isRecordGone(error)).toBe(false);
  });
});

describe('sayWhenGone', () => {
  it('says the sentence of the page for a record that is gone, and nothing for another failure', () => {
    expect(sayWhenGone(new ApiError(404, 'song 404', null), 'Song not found.')).toBe(
      'Song not found.',
    );
    expect(sayWhenGone(new ApiError(500, 'song 500', null), 'Song not found.')).toBeNull();
  });
});
