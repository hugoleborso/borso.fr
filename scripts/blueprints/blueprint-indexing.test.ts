import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const REPOSITORY_ROOT = resolve(import.meta.dirname, '../..');
const TSX = join(REPOSITORY_ROOT, 'node_modules/.bin/tsx');
const INDEXER = join(REPOSITORY_ROOT, 'scripts/blueprints/blueprint-indexing.ts');
const SPAWN_TIMEOUT_MILLISECONDS = 60_000;

const REFERENCE_FILE = 'apps/demo/api/src/reference.repository.ts';
const FOLLOWER_FILE = 'apps/demo/api/src/things.repository.ts';
const MERGED_FILE = 'apps/demo/api/src/merged.repository.ts';
const STAGED_FILE = 'apps/demo/api/src/staged.repository.ts';

const REFERENCE = `/**
 * @Blueprint repository-query
 * @BlueprintName Repository query
 * @BlueprintUsage Use when a repository reads rows.
 * @BlueprintDescription Reads rows and returns them.
 */
export function readRows(): string[] {
  return [];
}
`;

const LIST_THINGS = `export function listThings(): string[] {
  return [];
}
`;

const COUNT_THINGS = `export function countThings(): number {
  return 0;
}
`;

const MARKER = '// @FollowsBlueprint repository-query\n';

const FALLBACK_MESSAGE =
  'origin/main has no merge base with HEAD here, so markers are compared against HEAD';

const DETACHED_LIST_THINGS =
  `${FOLLOWER_FILE}: the \`@FollowsBlueprint repository-query\` marker that named ` +
  '`listThings` at the base revision now names `countThings`';

const repositories: string[] = [];

interface Repository {
  readonly write: (filePath: string, content: string) => void;
  readonly git: (...argumentList: string[]) => string;
  readonly check: () => { status: number | null; stderr: string };
}

function createRepository(files: Record<string, string>): Repository {
  const directory = mkdtempSync(join(tmpdir(), 'blueprint-indexing-'));
  repositories.push(directory);
  const environment = {
    ...process.env,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'indexer',
    GIT_AUTHOR_EMAIL: 'indexer@localhost',
    GIT_COMMITTER_NAME: 'indexer',
    GIT_COMMITTER_EMAIL: 'indexer@localhost',
  };
  const git = (...argumentList: string[]): string =>
    execFileSync('git', argumentList, { cwd: directory, env: environment, encoding: 'utf8' });
  const write = (filePath: string, content: string): void => {
    mkdirSync(join(directory, dirname(filePath)), { recursive: true });
    writeFileSync(join(directory, filePath), content);
  };
  const check = () => {
    const { status, stderr } = spawnSync(TSX, [INDEXER, '--check', '--root', directory], {
      cwd: REPOSITORY_ROOT,
      env: environment,
      encoding: 'utf8',
      timeout: SPAWN_TIMEOUT_MILLISECONDS,
    });
    return { status, stderr };
  };

  mkdirSync(join(directory, 'docs/standards'), { recursive: true });
  git('init', '-q', '-b', 'main');
  for (const [filePath, content] of Object.entries(files)) write(filePath, content);
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  return { write, git, check };
}

afterEach(() => {
  for (const directory of repositories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe('blueprint-indexing --check against git', () => {
  it(
    'reports a marker that a committed declaration detached from its subject since origin/main',
    () => {
      const repository = createRepository({
        [REFERENCE_FILE]: REFERENCE,
        [FOLLOWER_FILE]: `${MARKER}${LIST_THINGS}`,
      });
      repository.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
      repository.write(FOLLOWER_FILE, `${MARKER}${COUNT_THINGS}\n${LIST_THINGS}`);
      repository.git('commit', '-q', '-am', 'insert countThings under the marker');

      const { status, stderr } = repository.check();

      expect(stderr).toContain(DETACHED_LIST_THINGS);
      expect(stderr).not.toContain(FALLBACK_MESSAGE);
      expect(status).toBe(1);
    },
    SPAWN_TIMEOUT_MILLISECONDS,
  );

  it(
    'accepts a marker moved onto a declaration that already existed at origin/main',
    () => {
      const repository = createRepository({
        [REFERENCE_FILE]: REFERENCE,
        [FOLLOWER_FILE]: `${MARKER}${LIST_THINGS}\n${COUNT_THINGS}`,
      });
      repository.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
      repository.write(FOLLOWER_FILE, `${LIST_THINGS}\n${MARKER}${COUNT_THINGS}`);

      const { status, stderr } = repository.check();

      expect(stderr).toBe('');
      expect(status).toBe(0);
    },
    SPAWN_TIMEOUT_MILLISECONDS,
  );

  it(
    'holds a new unmarked file this branch stages, and not one a merge brings in',
    () => {
      const repository = createRepository({
        [REFERENCE_FILE]: REFERENCE,
        [FOLLOWER_FILE]: `${MARKER}${LIST_THINGS}`,
      });
      repository.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
      repository.git('checkout', '-q', '-b', 'other');
      repository.write(MERGED_FILE, COUNT_THINGS);
      repository.write(FOLLOWER_FILE, `${MARKER}${COUNT_THINGS}\n${LIST_THINGS}`);
      repository.git('add', '-A');
      repository.git('commit', '-q', '-m', 'an unmarked file and a detached marker, on other');
      repository.git('checkout', '-q', 'main');
      repository.write(REFERENCE_FILE, `${REFERENCE}\n${COUNT_THINGS}`);
      repository.git('commit', '-q', '-am', 'main moves on');
      repository.git('merge', '-q', '--no-commit', '--no-ff', 'other');

      expect(repository.check()).toEqual({ status: 0, stderr: '' });

      repository.write(STAGED_FILE, LIST_THINGS);
      repository.git('add', STAGED_FILE);
      const { status, stderr } = repository.check();

      expect(stderr).toContain(`${STAGED_FILE}: a new \`repository\` file carries no`);
      expect(stderr).not.toContain(MERGED_FILE);
      expect(stderr).not.toContain(DETACHED_LIST_THINGS);
      expect(status).toBe(1);
    },
    SPAWN_TIMEOUT_MILLISECONDS,
  );

  it(
    'says it compares against HEAD when origin/main is missing, and still checks uncommitted changes',
    () => {
      const repository = createRepository({
        [REFERENCE_FILE]: REFERENCE,
        [FOLLOWER_FILE]: `${MARKER}${LIST_THINGS}`,
      });
      repository.write(FOLLOWER_FILE, `${MARKER}${COUNT_THINGS}\n${LIST_THINGS}`);

      const { status, stderr } = repository.check();

      expect(stderr).toContain(FALLBACK_MESSAGE);
      expect(stderr).toContain(DETACHED_LIST_THINGS);
      expect(status).toBe(1);
    },
    SPAWN_TIMEOUT_MILLISECONDS,
  );
});
