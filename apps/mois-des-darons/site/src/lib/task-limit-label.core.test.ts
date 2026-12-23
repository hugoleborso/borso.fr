import { describe, expect, it } from 'vitest';
import { TASK_LIMITS } from '@domain/task-limit.core';
import { selectLimitLabelKey } from './task-limit-label.core';

// @FollowsBlueprint test-pure-unit
describe('selectLimitLabelKey', () => {
  it('names every limit, the one time only first', () => {
    expect(TASK_LIMITS.map(selectLimitLabelKey)).toEqual([
      'tasks.limit.once',
      'tasks.limit.daily',
      'tasks.limit.weekly',
      'tasks.limit.unlimited',
    ]);
  });
});
