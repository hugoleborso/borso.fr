import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api.client';
import { selectMissingSketchMessageKey } from './missing-sketch.core';

// @FollowsBlueprint test-pure-unit
describe('selectMissingSketchMessageKey', () => {
  it('says the composition is gone when the API answered 404', () => {
    expect(selectMissingSketchMessageKey(new ApiError(404, 'sketch 404', null))).toBe(
      'sketch.notFound',
    );
  });

  it.each([
    ['a refusal', new ApiError(503, 'sketch 503', null)],
    ['a read paused offline, which holds no error', null],
  ])('says the read failed for %s', (_case, error) => {
    expect(selectMissingSketchMessageKey(error)).toBe('common.loadFailed');
  });
});
