import { describe, expect, it } from 'vitest';
import { hasRead } from './query-read.utils';

// @FollowsBlueprint test-pure-unit
describe('hasRead', () => {
  it('trusts the data alone, so a failed refresh over kept data stays read', () => {
    const refreshFailed = { data: { account: null }, status: 'error', isSuccess: false };
    expect(hasRead(refreshFailed)).toBe(true);
    expect(hasRead({ data: undefined })).toBe(false);
  });

  it('counts an empty answer as read', () => {
    expect(hasRead({ data: null })).toBe(true);
  });
});
