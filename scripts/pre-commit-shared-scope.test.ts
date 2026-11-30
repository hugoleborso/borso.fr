import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const PRE_COMMIT = readFileSync(resolve(import.meta.dirname, '..', '.husky/pre-commit'), 'utf8');
const SHARED_SCOPE = /git diff --cached [^)]*-G'@borso\/shared' -- apps/u;
const IMPORTER = 'apps/talos/site/src/storage.adapter.ts';

const repositories: string[] = [];

function stageInScratchRepository(change: (git: (...command: string[]) => void) => void): string {
  const directory = mkdtempSync(join(tmpdir(), 'shared-scope-'));
  repositories.push(directory);
  const git = (...command: string[]): void => {
    execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=a', ...command], {
      cwd: directory,
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' },
    });
  };
  git('init', '-q');
  mkdirSync(join(directory, 'apps/talos/site/src'), { recursive: true });
  writeFileSync(join(directory, IMPORTER), "import { x } from '@borso/shared/a';\n");
  git('add', '.');
  git('commit', '-q', '-m', 'importer');
  change(git);
  const scope = SHARED_SCOPE.exec(PRE_COMMIT)?.[0] ?? 'false';
  return execFileSync('bash', ['-c', scope], { cwd: directory, encoding: 'utf8' });
}

afterEach(() => {
  for (const directory of repositories.splice(0)) rmSync(directory, { recursive: true });
});

describe('the pre-commit scope of shared-package-admission', () => {
  it('lists an importer renamed into a test file, so the gate runs on that commit', () => {
    const listed = stageInScratchRepository((git) => {
      git('mv', IMPORTER, IMPORTER.replace('.ts', '.test.ts'));
    });

    expect(listed).toContain('storage.adapter.test.ts');
  });

  it('lists nothing when no staged app line names @borso/shared', () => {
    const listed = stageInScratchRepository((git) => {
      git('commit', '-q', '--allow-empty', '-m', 'nothing');
    });

    expect(listed).toBe('');
  });
});
