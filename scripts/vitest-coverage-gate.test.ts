import { describe, expect, it } from 'vitest';
import { listFilesThatRerunEveryTest } from './vitest-coverage-gate';

describe('listFilesThatRerunEveryTest', () => {
  it('names the folder of the config whole, because a glob skips the dot folder of a worktree', () => {
    expect(
      listFilesThatRerunEveryTest('file:///repo/.claude/worktrees/a/apps/pragma/vitest.config.ts'),
    ).toEqual([
      '/repo/.claude/worktrees/a/apps/pragma/{vitest,vite}.config.*',
      '/repo/.claude/worktrees/a/apps/pragma/api/src/database/migrations/*.sql',
    ]);
  });
});
