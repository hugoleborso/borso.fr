import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const REPOSITORY_ROOT = resolve(import.meta.dirname, '../..');
const TSX = join(REPOSITORY_ROOT, 'node_modules/.bin/tsx');
const GATE = join(REPOSITORY_ROOT, 'scripts/quality/check-repeated-modules.ts');
const SPAWN_TIMEOUT_MILLISECONDS = 60_000;

const HELD = 'apps/pragma/api/src/logging.adapter.ts';
const COPY = 'apps/ninth/api/src/logging.adapter.ts';
const BEHAVIOUR = 'export function log(): void {}\n';

const repositories: string[] = [];

function createRepository() {
  const directory = mkdtempSync(join(tmpdir(), 'repeated-modules-'));
  repositories.push(directory);
  const git = (...command: string[]): void => {
    execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=a', ...command], {
      cwd: directory,
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' },
    });
  };
  const stage = (path: string, content: string): void => {
    mkdirSync(join(directory, dirname(path)), { recursive: true });
    writeFileSync(join(directory, path), content);
    git('add', path);
  };
  const check = (...options: string[]) =>
    spawnSync(TSX, [GATE, '--root', directory, ...options], {
      cwd: REPOSITORY_ROOT,
      encoding: 'utf8',
      timeout: SPAWN_TIMEOUT_MILLISECONDS,
    });
  git('init', '-q', '-b', 'main');
  stage(HELD, BEHAVIOUR);
  git('commit', '-q', '-m', 'pragma');
  return { git, stage, check };
}

afterEach(() => {
  for (const directory of repositories.splice(0)) rmSync(directory, { recursive: true });
});

// @FollowsBlueprint test-pure-unit
describe('check-repeated-modules', () => {
  it('refuses a staged file copied from another application, and names it', () => {
    const { stage, check } = createRepository();
    stage(COPY, BEHAVIOUR);

    const { status, stderr } = check();

    expect(status).toBe(1);
    expect(stderr).toContain(`${COPY} is identical to ${HELD}`);
  });

  it('refuses a committed copy when the pull request names its base', () => {
    const { git, stage, check } = createRepository();
    git('checkout', '-q', '-b', 'ninth');
    stage(COPY, BEHAVIOUR);
    git('commit', '-q', '-m', 'ninth');

    expect(check('--added-since=main').status).toBe(1);
  });

  it.each([[], ['--added-since=main']])(
    'refuses a copy when the same change deletes a file that looks like it',
    (...options) => {
      const { git, stage, check } = createRepository();
      const longBehaviour = 'export const step = (n: number): number => n + 1;\n'.repeat(20);
      stage(HELD, longBehaviour);
      stage('apps/talos/api/src/old.ts', `${longBehaviour}export const old = 1;\n`);
      git('commit', '-q', '-m', 'talos');
      git('checkout', '-q', '-b', 'ninth');
      git('rm', '-q', 'apps/talos/api/src/old.ts');
      stage(COPY, longBehaviour);
      if (options.length > 0) git('commit', '-q', '-m', 'ninth');

      const { status, stderr } = check(...options);

      expect(status).toBe(1);
      expect(stderr).toContain(COPY);
    },
  );

  it('passes a file moved from one application to another', () => {
    const { git, check } = createRepository();
    mkdirSync(join(repositories[0] ?? '', dirname(COPY)), { recursive: true });
    git('mv', HELD, COPY);

    expect(check().status).toBe(0);
  });

  it('lists the copies that exist, and refuses none of them', () => {
    const { git, stage, check } = createRepository();
    stage(COPY, BEHAVIOUR);
    git('commit', '-q', '-m', 'ninth');

    expect(check().status).toBe(0);
    expect(check('--list').stdout).toBe(`${COPY} ${HELD}\n`);
  });
});
