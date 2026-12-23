import { describe, expect, it } from 'vitest';
import { ApiError } from '../api.client';
import { readSketchRefusal, SAID_WHEN_SKETCH_RELOADED } from './sketch-refusal.core';

// @FollowsBlueprint test-pure-unit
describe('readSketchRefusal', () => {
  it('reads the lane, inspiration or clip another member removed', () => {
    for (const code of ['lane-not-found', 'inspiration-not-found', 'clip-not-found'] as const) {
      expect(readSketchRefusal(new ApiError(404, 'clip 404', { error: code }))).toBe(code);
    }
  });

  it('reads no refusal from another failure or from an error the API did not answer', () => {
    expect(readSketchRefusal(new ApiError(500, 'clip 500', { error: 'boom' }))).toBeNull();
    expect(readSketchRefusal(new Error('offline'))).toBeNull();
    expect(readSketchRefusal({ body: { error: 'clip-not-found' } })).toBeNull();
  });
});

describe('SAID_WHEN_SKETCH_RELOADED', () => {
  it('leaves to the sketch only the refusal it explains itself', () => {
    const removed = new ApiError(404, 'clip 404', { error: 'clip-not-found' });
    expect(SAID_WHEN_SKETCH_RELOADED.isSaidByScreen(removed)).toBe(true);
    expect(SAID_WHEN_SKETCH_RELOADED.isSaidByScreen(new Error('offline'))).toBe(false);
  });
});
