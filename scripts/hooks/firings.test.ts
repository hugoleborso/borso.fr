import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const TALLY = 'docs/quality/hook-firings/claude/some-feature.tsv';
const HOOK_INPUT = {
  hook_event_name: 'PostToolUse',
  tool_name: 'ReadNotifications',
  session_id: 'session-1',
};
const repositories: string[] = [];

const git = (repository: string, ...args: string[]): string =>
  execFileSync('git', args, { cwd: repository, encoding: 'utf8' });

const runNode = (repository: string, script: string, args: string[] = [], input = '') =>
  spawnSync(process.execPath, [join(repository, script), ...args], {
    cwd: repository,
    input,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repository },
  });

function createRepository(): string {
  const repository = mkdtempSync(join(tmpdir(), 'firings-'));
  repositories.push(repository);
  cpSync(resolve(import.meta.dirname), join(repository, 'scripts/hooks'), { recursive: true });
  writeFileSync(
    join(repository, 'scripts/hooks/hook.ts'),
    [
      "import { runHook } from './hook-runner.adapter.ts';",
      "import { notificationGetsNoReply } from './checks/notification-gets-no-reply.core.ts';",
      'runHook({ PreToolUse: [], PostToolUse: [notificationGetsNoReply], PostToolUseFailure: [], Stop: [], SessionStart: [] });',
    ].join('\n'),
  );
  git(repository, 'init', '-q', '-b', 'claude/some-feature');
  return repository;
}

afterEach(() => {
  for (const repository of repositories.splice(0)) {
    rmSync(repository, { recursive: true, force: true });
  }
});

// @FollowsBlueprint test-node-adapter
describe('a hook that only advises', () => {
  it('is counted in the git directory, then staged in the tally of its branch', () => {
    const repository = createRepository();
    runNode(repository, 'scripts/hooks/hook.ts', [], JSON.stringify(HOOK_INPUT));
    runNode(repository, 'scripts/hooks/hook.ts', [], JSON.stringify(HOOK_INPUT));
    expect(existsSync(join(repository, TALLY))).toBe(false);

    expect(runNode(repository, 'scripts/hooks/firings.ts', ['fold']).status).toBe(0);

    expect(readFileSync(join(repository, TALLY), 'utf8')).toMatch(
      /^\d{4}-\d\d-\d\d\tnotification-gets-no-reply\tcontext\t2\n$/u,
    );
    expect(git(repository, 'diff', '--cached', '--name-only')).toBe(`${TALLY}\n`);
    expect(existsSync(join(repository, '.git/hook-firings.tsv'))).toBe(false);
  });

  it('is not counted for a call that belongs to no session', () => {
    const repository = createRepository();
    const { session_id: _session, ...orphan } = HOOK_INPUT;
    runNode(repository, 'scripts/hooks/hook.ts', [], JSON.stringify(orphan));
    expect(existsSync(join(repository, '.git/hook-firings.tsv'))).toBe(false);
  });
});

it('refuses an unknown command', () => {
  const repository = createRepository();
  expect(runNode(repository, 'scripts/hooks/firings.ts', ['list']).status).toBe(1);
});
