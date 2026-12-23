import { describe, expect, it } from 'vitest';
import { INPUT_BOUNDS } from './input-bounds.core';

// @FollowsBlueprint test-pure-unit
describe('INPUT_BOUNDS', () => {
  it('lets a vote go from 1 to 100 points and a goal from 1 to 9,999', () => {
    expect(INPUT_BOUNDS.votePoints).toEqual({ minimum: 1, maximum: 100 });
    expect(INPUT_BOUNDS.goalPoints).toEqual({ minimum: 1, maximum: 9_999 });
  });

  it('refuses an empty task title and an empty refusal reason, and accepts an empty detail', () => {
    expect(INPUT_BOUNDS.taskTitleLength.minimum).toBe(1);
    expect(INPUT_BOUNDS.refusalReasonLength.minimum).toBe(1);
    expect(INPUT_BOUNDS.taskDetailLength.minimum).toBe(0);
  });

  it('holds a pseudo between 2 and 16 characters and a password between 8 and 128', () => {
    expect(INPUT_BOUNDS.pseudoLength).toEqual({ minimum: 2, maximum: 16 });
    expect(INPUT_BOUNDS.passwordLength).toEqual({ minimum: 8, maximum: 128 });
  });

  it('takes a photo of 5 MiB at most, and never an empty one', () => {
    expect(INPUT_BOUNDS.photoBytes).toEqual({ minimum: 1, maximum: 5_242_880 });
  });
});
