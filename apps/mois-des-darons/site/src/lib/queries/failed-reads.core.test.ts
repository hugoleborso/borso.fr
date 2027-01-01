import { describe, expect, it } from 'vitest';
import { isReadMissing } from './failed-reads.core';

const READ = { data: {}, isError: false };
const LOADING = { data: undefined, isError: false };
const FAILED = { data: undefined, isError: true };
const KEPT_AFTER_A_FAILED_REFRESH = { data: {}, isError: true };

// @FollowsBlueprint test-pure-unit
describe('isReadMissing', () => {
  it('holds once one read failed and left nothing', () => {
    expect(isReadMissing([READ, FAILED])).toBe(true);
  });

  it('waits for a first read, even beside a refresh that failed over kept data', () => {
    expect(isReadMissing([READ, LOADING])).toBe(false);
    expect(isReadMissing([KEPT_AFTER_A_FAILED_REFRESH, LOADING])).toBe(false);
  });
});
