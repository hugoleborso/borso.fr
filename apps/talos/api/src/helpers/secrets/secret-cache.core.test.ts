import { describe, expect, it } from 'vitest';
import { selectFreshSecret } from './secret-cache.core';

const READ_AT = 1_000;
const FIVE_MINUTES = 300_000;

// @FollowsBlueprint test-pure-unit
describe('selectFreshSecret', () => {
  it('serves a secret again for five minutes, then has it read anew', () => {
    const cached = { value: 'jeton', readAt: READ_AT };
    expect(selectFreshSecret(cached, READ_AT)).toBe('jeton');
    expect(selectFreshSecret(cached, READ_AT + FIVE_MINUTES - 1)).toBe('jeton');
    expect(selectFreshSecret(cached, READ_AT + FIVE_MINUTES)).toBeUndefined();
  });

  it('has a secret read when it never was', () => {
    expect(selectFreshSecret(undefined, READ_AT)).toBeUndefined();
  });
});
