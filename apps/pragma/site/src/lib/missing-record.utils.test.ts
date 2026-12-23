import { describe, expect, it } from 'vitest';
import { ApiError } from './api.client';
import { isRecordGone, SAID_WHEN_GONE, sayWhenGone } from './missing-record.utils';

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

  it('is what a record page says by itself', () => {
    expect(SAID_WHEN_GONE.isSaidByScreen(new ApiError(404, 'song 404', null))).toBe(true);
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
