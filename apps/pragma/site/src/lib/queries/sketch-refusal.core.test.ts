import { SKETCH_REFUSALS } from '@domain/sketch.core';
import { describe, expect, it } from 'vitest';
import { readSketchRefusalBody } from './sketch-refusal.core';

// @FollowsBlueprint test-pure-unit
describe('readSketchRefusalBody', () => {
  it.each(SKETCH_REFUSALS)('reads %s', (code) => {
    expect(readSketchRefusalBody({ error: code })).toBe(code);
  });

  it('reads no refusal from another answer', () => {
    for (const body of ['<html>', null, { error: 'boom' }]) {
      expect(readSketchRefusalBody(body)).toBeNull();
    }
  });
});
