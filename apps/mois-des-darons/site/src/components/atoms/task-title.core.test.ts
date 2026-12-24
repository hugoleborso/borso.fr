import { describe, expect, it } from 'vitest';
import { selectTaskTitleFit } from './task-title.core';

// @FollowsBlueprint test-pure-unit
describe('selectTaskTitleFit', () => {
  it('keeps the size of a title of forty letters', () => {
    expect(selectTaskTitleFit('a'.repeat(40))).toBe('short');
  });

  it('sets a longer title smaller', () => {
    expect(selectTaskTitleFit('a'.repeat(41))).toBe('long');
  });
});
