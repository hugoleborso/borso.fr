import { describe, expect, it } from 'vitest';
import { CHANGE_CONFLICT } from './change-conflict.core';

// @FollowsBlueprint test-pure-unit
describe('CHANGE_CONFLICT', () => {
  it('is the word a page already open reads in a refusal', () => {
    expect(CHANGE_CONFLICT).toBe('change-conflict');
  });
});
