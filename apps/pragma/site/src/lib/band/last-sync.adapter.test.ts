// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { forgetLastSync, noteLastSync, readLastSync } from './last-sync.adapter';

const MOMENT = new Date('2026-12-25T20:00:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('the time of the last sync', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('is noted for one member and forgotten alone', () => {
    noteLastSync('anna', MOMENT);
    noteLastSync('ben', MOMENT);
    forgetLastSync('anna');
    expect(readLastSync('anna')).toBeNull();
    expect(readLastSync('ben')).toEqual(MOMENT);
  });

  it('is unknown when what was noted is no date', () => {
    localStorage.setItem('pragma.last-sync.anna', 'yesterday');
    expect(readLastSync('anna')).toBeNull();
  });
});
