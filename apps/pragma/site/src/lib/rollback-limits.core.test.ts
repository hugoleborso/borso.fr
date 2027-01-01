import { describe, expect, it } from 'vitest';
import { isBandReadPutBack } from './rollback-limits.core';

// @FollowsBlueprint test-pure-unit
describe('isBandReadPutBack', () => {
  it('holds for a read of the band that no screen held before the rollback', () => {
    const songs = { queryKey: ['songs'] };
    const session = { queryKey: ['auth', 'session'] };
    expect(isBandReadPutBack(songs, new Set())).toBe(true);
    expect(isBandReadPutBack(songs, new Set([songs]))).toBe(false);
    expect(isBandReadPutBack(session, new Set())).toBe(false);
  });
});
