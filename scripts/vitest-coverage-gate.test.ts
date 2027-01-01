import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { listRerunTriggers } from './vitest-coverage-gate';

describe('listRerunTriggers', () => {
  it('names the folder of the config whole, because a glob skips the dot folder of a worktree', () => {
    expect(
      listRerunTriggers('file:///repo/.claude/worktrees/a/apps/pragma/vitest.config.ts'),
    ).toEqual([
      '/repo/.claude/worktrees/a/apps/pragma/{vitest,vite}.config.*',
      '/repo/.claude/worktrees/a/apps/pragma/api/src/database/migrations/*.sql',
    ]);
  });
});

describe('the tests of a site', () => {
  it.each(globSync('apps/*/vitest{,.mutation}.config.ts'))(
    'wait by the turns of their own program in %s, not by the clock of a busy machine',
    (config) => {
      expect(readFileSync(config, 'utf8')).toContain('@borso/shared/build/waits-counted-in-turns');
    },
  );

  it.each(globSync('apps/*/vitest.mutation.config.ts'))(
    'load that setup file from the copy a mutation run makes of %s, which Vite refuses by default',
    (config) => {
      const [before, after] = readFileSync(config, 'utf8').split(
        '@borso/shared/build/waits-counted-in-turns',
      );
      expect(after).toBeDefined();
      expect(before?.split('server: { fs: { strict: false } }')).toHaveLength(2);
    },
  );
});
