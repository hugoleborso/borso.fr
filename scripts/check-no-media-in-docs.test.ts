import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const CHECK = resolve(import.meta.dirname, 'check-no-media-in-docs.sh');
const SCREENSHOT = 'docs/features/talos/home/validation/visual-validation-2026-12-08-1016/a.png';

const repositories: string[] = [];

interface Repository {
  readonly git: (...command: string[]) => void;
  readonly write: (path: string) => void;
  readonly check: (...argumentsList: string[]) => { status: number | null; output: string };
}

function scratchRepository(): Repository {
  const directory = mkdtempSync(join(tmpdir(), 'no-media-in-docs-'));
  repositories.push(directory);
  const git = (...command: string[]): void => {
    execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=a', ...command], {
      cwd: directory,
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' },
    });
  };
  const write = (path: string): void => {
    mkdirSync(join(directory, dirname(path)), { recursive: true });
    writeFileSync(join(directory, path), 'x');
  };
  const check = (...argumentsList: string[]): { status: number | null; output: string } => {
    const result = spawnSync('bash', [CHECK, ...argumentsList], {
      cwd: directory,
      encoding: 'utf8',
    });
    return { status: result.status, output: result.stdout + result.stderr };
  };
  git('init', '-q', '-b', 'main');
  write('README.md');
  git('add', '.');
  git('commit', '-q', '-m', 'root');
  return { git, write, check };
}

afterEach(() => {
  for (const directory of repositories.splice(0)) rmSync(directory, { recursive: true });
});

describe('check-no-media-in-docs on the staged additions', () => {
  it('refuses a screenshot staged under docs/ and names it', () => {
    const repository = scratchRepository();
    repository.write(SCREENSHOT);
    repository.git('add', '.');

    const result = repository.check();

    expect(result.status).toBe(1);
    expect(result.output).toContain(SCREENSHOT);
  });

  it('accepts an image under docs/assets/ and one an app ships', () => {
    const repository = scratchRepository();
    repository.write('docs/assets/readme/hero.png');
    repository.write('apps/talos/site/public/icon.png');
    repository.git('add', '.');

    expect(repository.check().status).toBe(0);
  });

  it('accepts a markdown report under docs/', () => {
    const repository = scratchRepository();
    repository.write('docs/features/talos/home/validation/visual-validation-2026-12-08-1016.md');
    repository.git('add', '.');

    expect(repository.check().status).toBe(0);
  });
});

describe('check-no-media-in-docs on a range', () => {
  it('refuses a screenshot a branch commit added even after a later commit deleted it', () => {
    const repository = scratchRepository();
    repository.git('checkout', '-q', '-b', 'feature');
    repository.write(SCREENSHOT);
    repository.git('add', '.');
    repository.git('commit', '-q', '-m', 'add');
    repository.git('rm', '-q', SCREENSHOT);
    repository.git('commit', '-q', '-m', 'remove');

    const result = repository.check('main');

    expect(result.status).toBe(1);
    expect(result.output).toContain(SCREENSHOT);
  });

  it('ignores a screenshot main already held before the branch', () => {
    const repository = scratchRepository();
    repository.write(SCREENSHOT);
    repository.git('add', '.');
    repository.git('commit', '-q', '-m', 'legacy');
    repository.git('checkout', '-q', '-b', 'feature');
    repository.write('docs/notes.md');
    repository.git('add', '.');
    repository.git('commit', '-q', '-m', 'notes');

    expect(repository.check('main').status).toBe(0);
  });
});
