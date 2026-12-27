import { describe, expect, it } from 'vitest';
import { ChangeConflictError, readChangeConflict } from './change-conflict.core';

// @FollowsBlueprint test-pure-unit
describe('readChangeConflict', () => {
  it('reads the refusal of a conflicting change, and nothing of another failure', () => {
    expect(readChangeConflict(new ChangeConflictError(['artist']))).toEqual({
      error: 'change-conflict',
      fields: ['artist'],
    });
    expect(new ChangeConflictError(['artist'])).toMatchObject({
      name: 'ChangeConflictError',
      message: 'change-conflict',
    });
    expect(readChangeConflict(new Error('change-conflict'))).toBeNull();
  });
});
