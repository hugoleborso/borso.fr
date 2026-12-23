import { describe, expect, it } from 'vitest';
import { ApiError } from '../api.client';
import {
  isInspirationDeletedMeanwhile,
  readInspirationRefusal,
  SAID_WHEN_INSPIRATION_REFUSED,
} from './inspiration-refusal.core';

// @FollowsBlueprint test-pure-unit
describe('readInspirationRefusal', () => {
  it('reads the sketches that still use an inspiration', () => {
    const error = new ApiError(409, 'delete 409', {
      error: 'inspiration-in-use',
      sketches: [{ compositionId: 'composition-1', title: 'New 7' }],
    });
    expect(readInspirationRefusal(error)).toEqual({
      kind: 'inspiration-in-use',
      sketches: [{ compositionId: 'composition-1', title: 'New 7' }],
    });
  });

  it('reads an inspiration another member deleted', () => {
    const error = new ApiError(404, 'update 404', { error: 'inspiration-not-found' });
    expect(readInspirationRefusal(error)).toEqual({ kind: 'inspiration-not-found' });
  });

  it('leaves any other failure to the notice, a gateway page or a thrown error alike', () => {
    for (const error of [new ApiError(502, 'delete 502', '<html>'), new Error('offline')]) {
      expect(readInspirationRefusal(error)).toBeNull();
      expect(SAID_WHEN_INSPIRATION_REFUSED.isSaidByScreen(error)).toBe(false);
    }
  });

  it('tells an inspiration another member deleted from any other refusal', () => {
    const deleted = new ApiError(404, 'delete 404', { error: 'inspiration-not-found' });
    const inUse = new ApiError(409, 'delete 409', { error: 'inspiration-in-use', sketches: [] });
    expect(isInspirationDeletedMeanwhile(deleted)).toBe(true);
    expect(isInspirationDeletedMeanwhile(inUse)).toBe(false);
    expect(isInspirationDeletedMeanwhile(new Error('offline'))).toBe(false);
    expect(SAID_WHEN_INSPIRATION_REFUSED.isSaidByScreen(inUse)).toBe(true);
  });
});
