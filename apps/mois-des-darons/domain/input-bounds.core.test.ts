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

  it('gives a board a name of 1 to 40 characters and 1 to 8 cells', () => {
    expect(INPUT_BOUNDS.boardNameLength).toEqual({ minimum: 1, maximum: 40 });
    expect(INPUT_BOUNDS.boardCells).toEqual({ minimum: 1, maximum: 8 });
  });

  it('lets every text of a component be empty', () => {
    expect(INPUT_BOUNDS.componentTitleLength).toEqual({ minimum: 0, maximum: 60 });
    expect(INPUT_BOUNDS.componentTextLength).toEqual({ minimum: 0, maximum: 120 });
    expect(INPUT_BOUNDS.lightTextLength).toEqual({ minimum: 0, maximum: 24 });
  });

  it('compares a light with a number from 0 to 99,999', () => {
    expect(INPUT_BOUNDS.lightThreshold).toEqual({ minimum: 0, maximum: 99_999 });
  });

  it('keeps 1 to 100 values in a filter, each of 64 characters at most', () => {
    expect(INPUT_BOUNDS.filterValues).toEqual({ minimum: 1, maximum: 100 });
    expect(INPUT_BOUNDS.filterValueLength).toEqual({ minimum: 1, maximum: 64 });
  });
});
