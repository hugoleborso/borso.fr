import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const PUBLISH = resolve(import.meta.dirname, 'publish-screenshots.sh');
const PRE_PUSH = resolve(import.meta.dirname, '..', '..', '.husky/pre-push');
const FOLDER = 'docs/features/talos/home/validation/visual-validation-2026-12-08-1016';
const ORPHAN = 'screenshots/claude/home';
const URL_BASE = `https://raw.githubusercontent.com/owner/repo/refs/heads/${ORPHAN}/${FOLDER}`;

const directories: string[] = [];

function scratch(prefix: string): string {
  const directory = mkdtempSync(join(tmpdir(), prefix));
  directories.push(directory);
  return directory;
}

const ENVIRONMENT = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' };

function git(directory: string, ...command: string[]): string {
  return execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=a', ...command], {
    cwd: directory,
    env: ENVIRONMENT,
    encoding: 'utf8',
  }).trim();
}

function featureCheckout(): { checkout: string; remote: string } {
  const remote = join(scratch('publish-remote-'), 'owner', 'repo.git');
  execFileSync('git', ['init', '-q', '--bare', remote], { env: ENVIRONMENT });
  const checkout = scratch('publish-checkout-');
  git(checkout, 'init', '-q', '-b', 'main');
  git(checkout, 'remote', 'add', 'origin', remote);
  writeFileSync(join(checkout, 'README.md'), 'x');
  git(checkout, 'add', '.');
  git(checkout, 'commit', '-q', '-m', 'root');
  git(checkout, 'checkout', '-q', '-b', 'claude/home');
  return { checkout, remote };
}

function publish(
  checkout: string,
  ...argumentsList: string[]
): { status: number | null; stdout: string } {
  const result = spawnSync('bash', [PUBLISH, ...argumentsList], {
    cwd: checkout,
    env: {
      ...ENVIRONMENT,
      GIT_AUTHOR_NAME: 'a',
      GIT_AUTHOR_EMAIL: 'a@b',
      GIT_COMMITTER_NAME: 'a',
      GIT_COMMITTER_EMAIL: 'a@b',
    },
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout };
}

function image(name: string): string {
  const path = join(scratch('publish-image-'), name);
  writeFileSync(path, name);
  return path;
}

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe('publish-screenshots', () => {
  it('prints the folder URL on the orphan branch without pushing', () => {
    const { checkout, remote } = featureCheckout();

    const result = publish(checkout, '--url', FOLDER);

    expect(result.stdout).toBe(`${URL_BASE}/\n`);
    expect(git(remote, 'branch', '--list')).toBe('');
  });

  it('pushes the files to an orphan branch that shares no commit with the feature branch', () => {
    const { checkout, remote } = featureCheckout();

    const result = publish(checkout, FOLDER, image('a.png'));

    expect(result.stdout).toBe(`${URL_BASE}/a.png\n`);
    expect(git(remote, 'ls-tree', '-r', '--name-only', ORPHAN)).toBe(`${FOLDER}/a.png`);
    expect(git(remote, 'rev-list', '--count', ORPHAN)).toBe('1');
    expect(git(checkout, 'status', '--porcelain')).toBe('');
    expect(git(checkout, 'branch', '--show-current')).toBe('claude/home');
  });

  it('adds a second run on top of the first and keeps both', () => {
    const { checkout, remote } = featureCheckout();
    publish(checkout, FOLDER, image('a.png'));

    publish(checkout, `${FOLDER}-2`, image('b.png'));

    expect(git(remote, 'ls-tree', '-r', '--name-only', ORPHAN).split('\n')).toEqual([
      `${FOLDER}-2/b.png`,
      `${FOLDER}/a.png`,
    ]);
    expect(git(remote, 'show', `${ORPHAN}:${FOLDER}-2/b.png`)).toBe('b.png');
  });

  it('refuses to run from main, so no screenshot branch is named after it', () => {
    const { checkout } = featureCheckout();
    git(checkout, 'checkout', '-q', 'main');

    expect(publish(checkout, FOLDER, image('a.png')).status).toBe(2);
  });
});

describe('the pre-push hook on a screenshots branch', () => {
  it('exits before any gate when every pushed ref is a screenshots/ branch', () => {
    const hook = readFileSync(PRE_PUSH, 'utf8');
    const zeros = '0'.repeat(40);
    const result = spawnSync('sh', ['-c', hook], {
      input: `abc1 ${'1'.repeat(40)} refs/heads/${ORPHAN} ${zeros}\n`,
      cwd: scratch('pre-push-'),
      encoding: 'utf8',
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('only screenshots/ branches pushed');
  });
});
