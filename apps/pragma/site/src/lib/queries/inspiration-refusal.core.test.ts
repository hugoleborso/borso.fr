import { describe, expect, it } from 'vitest';
import { readInspirationRefusalBody } from './inspiration-refusal.core';

// @FollowsBlueprint test-pure-unit
describe('readInspirationRefusalBody', () => {
  it('reads the sketches that still use an inspiration', () => {
    const sketches = [{ compositionId: 'composition-1', title: 'New 7' }];
    expect(readInspirationRefusalBody({ error: 'inspiration-in-use', sketches })).toEqual({
      kind: 'inspiration-in-use',
      sketches,
    });
  });

  it('reads an inspiration another member deleted', () => {
    expect(readInspirationRefusalBody({ error: 'inspiration-not-found' })).toEqual({
      kind: 'inspiration-not-found',
    });
  });

  it('reads no refusal from another answer, a gateway page included', () => {
    for (const body of ['<html>', null, { error: 'boom' }]) {
      expect(readInspirationRefusalBody(body)).toBeNull();
    }
  });
});
