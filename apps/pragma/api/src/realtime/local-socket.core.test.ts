import { describe, expect, it } from 'vitest';
import { isSocketReplyAccepted } from './local-socket.core';

// @FollowsBlueprint test-pure-unit
describe('isSocketReplyAccepted', () => {
  it('accepts only the status the gateway reads as an accepted connection', () => {
    expect(isSocketReplyAccepted({ statusCode: 200 })).toBe(true);
    expect(isSocketReplyAccepted({ statusCode: 401 })).toBe(false);
    expect(isSocketReplyAccepted({ statusCode: 400 })).toBe(false);
  });
});
