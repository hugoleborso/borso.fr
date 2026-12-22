import { describe, expect, it } from 'vitest';
import { selectMessageLength } from './message-length.core';

// @FollowsBlueprint test-pure-unit
describe('selectMessageLength', () => {
  it('calls a message long from the forty-ninth character', () => {
    expect(selectMessageLength('a'.repeat(48))).toBe('short');
    expect(selectMessageLength('a'.repeat(49))).toBe('long');
  });
});
