import { describe, expect, it } from 'vitest';
import { selectDiscardLabelKey } from './discard-label.core';

// @FollowsBlueprint test-pure-unit
describe('selectDiscardLabelKey', () => {
  it('tells a refused task from one nobody gave points to', () => {
    expect(selectDiscardLabelKey('refused')).toBe('tasks.reason.refused');
    expect(selectDiscardLabelKey('no-points-vote')).toBe('tasks.reason.no-points-vote');
  });
});
