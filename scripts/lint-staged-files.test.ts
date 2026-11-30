import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..');
const GATE = resolve(import.meta.dirname, 'lint-staged-files.sh');
const READS_A_DECLARED_GLOBAL = 'apps/pragma/site/src/lib/query-client.setup.ts';

describe('lint-staged-files.sh', () => {
  it('keeps the declaration files of a project, so a staged file reading a declared global passes', () => {
    expect(readFileSync(resolve(ROOT, READS_A_DECLARED_GLOBAL), 'utf8')).toContain(
      '__BUILD_VERSION__',
    );
    const run = spawnSync(GATE, [READS_A_DECLARED_GLOBAL], {
      cwd: ROOT,
      encoding: 'utf8',
    });

    expect(run.stdout + run.stderr).not.toContain('no-unsafe-assignment');
    expect(run.status).toBe(0);
  });
});
