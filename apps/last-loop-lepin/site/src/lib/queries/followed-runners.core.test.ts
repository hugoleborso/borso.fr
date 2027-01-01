import { describe, expect, it } from 'vitest';
import { applyFollowChange } from './followed-runners.core';

// @FollowsBlueprint test-pure-unit
describe('applyFollowChange', () => {
  it.each([
    ['adds a runner followed', false, ['bruno'], ['bruno', 'alice']],
    ['keeps once a runner followed already', false, ['alice', 'bruno'], ['bruno', 'alice']],
    ['takes off a runner no longer followed', true, ['alice', 'bruno'], ['bruno']],
    ['leaves a list the runner had left', true, ['bruno'], ['bruno']],
  ])('%s', (_case, isFollowing, known, expected) => {
    expect(applyFollowChange(known, { runnerSlug: 'alice', isFollowing })).toEqual(expected);
  });
});
