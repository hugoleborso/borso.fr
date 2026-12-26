import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const KAIZEN_SCRIPT = resolve(import.meta.dirname, 'kaizen.sh');
const FRICTION_LOG = 'docs/kaizen/claude/some-feature.md';
const ENTRY = 'scripts/an-entry.sh';
const INVENTORY = 'docs/features/meta/lessons-from-pr-1/inventory.md';

const repositories: string[] = [];

interface Repository {
  readonly directory: string;
  readonly git: (...args: string[]) => string;
  readonly kaizen: (
    checkout: string,
    ...command: string[]
  ) => { status: number | null; stdout: string };
}

function createRepository(commits: Record<string, string | null>[]): Repository {
  const directory = mkdtempSync(join(tmpdir(), 'kaizen-'));
  repositories.push(directory);
  const { KAIZEN_AGENT: _inheritedWriter, ...inherited } = process.env;
  const environment = {
    ...inherited,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'sweep',
    GIT_AUTHOR_EMAIL: 'sweep@localhost',
    GIT_COMMITTER_NAME: 'sweep',
    GIT_COMMITTER_EMAIL: 'sweep@localhost',
  };
  const git = (...args: string[]): string =>
    execFileSync('git', args, { cwd: directory, env: environment, encoding: 'utf8' });

  mkdirSync(join(directory, 'scripts'));
  copyFileSync(KAIZEN_SCRIPT, join(directory, 'scripts/kaizen.sh'));
  git('init', '-q', '-b', 'main');
  for (const files of commits) {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(join(directory, dirname(path)), { recursive: true });
      if (content === null) rmSync(join(directory, path));
      else writeFileSync(join(directory, path), content);
    }
    git('add', '-A');
    git('commit', '-q', '-m', 'step');
  }
  const kaizen = (checkout: string, ...command: string[]) => {
    const { status, stdout } = spawnSync(join(checkout, 'scripts/kaizen.sh'), command, {
      cwd: checkout,
      env: environment,
      encoding: 'utf8',
    });
    return { status, stdout };
  };
  return { directory, git, kaizen };
}

function kaizenAfter(
  commits: Record<string, string | null>[],
  ...command: string[]
): { status: number | null; stdout: string } {
  const repository = createRepository(commits);
  return repository.kaizen(repository.directory, ...command);
}

const lines = (count: number): string => 'line\n'.repeat(count);

afterEach(() => {
  for (const directory of repositories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('kaizen.sh balance', () => {
  it('refuses a sweep that adds more code than it removes, whatever markdown it cuts', () => {
    const before = { [ENTRY]: lines(2), 'docs/standards/a.md': lines(9) };
    const sweep = { 'scripts/new.ts': lines(5), 'docs/standards/a.md': lines(1) };
    const { status, stdout } = kaizenAfter([before, { ...sweep, [ENTRY]: '' }], 'balance', 'HEAD^');

    expect(stdout).toContain('Balance: added 5, removed 2 outside');
    expect(status).toBe(1);
  });

  it('refuses a sweep whose inventory leaves the operator a question', () => {
    const sweep = {
      [INVENTORY]: '| 18 | the poster | read | a signed address | question for him |\n',
    };
    const { status, stdout } = kaizenAfter([{ [ENTRY]: lines(1) }, sweep], 'balance', 'HEAD^');

    expect(stdout).toContain('| 18 | the poster');
    expect(status).toBe(1);
  });

  it("lets a sweep through that commits the operator's waiver", () => {
    const sweep = {
      'scripts/new.ts': lines(5),
      'docs/features/meta/lessons-from-pr-9/balance-waiver.md': lines(1),
    };
    const { status, stdout } = kaizenAfter([{ [ENTRY]: lines(1) }, sweep], 'balance', 'HEAD^');

    expect(stdout).toContain('Waived by the operator');
    expect(status).toBe(0);
  });

  it('counts no line removed from a skill or an agent definition, so cutting one cannot pay for an addition', () => {
    const before = { '.claude/skills/a/SKILL.md': lines(9), '.claude/agents/a.md': lines(9) };
    const sweep = {
      '.claude/skills/a/SKILL.md': lines(1),
      '.claude/agents/a.md': lines(2),
      'a.sh': lines(2),
    };
    const { status, stdout } = kaizenAfter([before, sweep], 'balance', 'HEAD^');

    expect(stdout).toContain('Balance: added 2, removed 0 outside');
    expect(status).toBe(1);
  });

  it('counts what an agent wrote and never committed, untracked files included', () => {
    const repository = createRepository([{ [ENTRY]: lines(4) }]);
    writeFileSync(join(repository.directory, ENTRY), lines(1));
    writeFileSync(join(repository.directory, 'scripts/new.ts'), lines(2));
    writeFileSync(join(repository.directory, 'scripts/new.test.ts'), lines(9));
    const { status, stdout } = repository.kaizen(repository.directory, 'balance', 'HEAD');

    expect(stdout).toContain('Balance: added 2, removed 3 outside');
    expect(status).toBe(0);
  });

  it('passes a sweep that removes as much as it adds, and leaves out what a sweep does not count', () => {
    const sweep = {
      [INVENTORY]: lines(9),
      [FRICTION_LOG]: lines(9),
      'docs/adr/a.md': lines(9),
      'docs/dantotsus/a.md': lines(9),
      'docs/operator-backlog/a.md': lines(9),
      'docs/quality/hook-firings/a.tsv': lines(9),
      'pnpm-lock.yaml': lines(9),
      'infra/test/__snapshots__/a.json': lines(9),
      'a.sh': lines(3),
      [ENTRY]: lines(7),
    };
    const { status, stdout } = kaizenAfter([{ [ENTRY]: lines(10) }, sweep], 'balance', 'HEAD^');

    expect(stdout).toContain('Balance: added 3, removed 3 outside');
    expect(status).toBe(0);
  });
});

describe('kaizen.sh log', () => {
  const ONE_COMMIT = [{ 'README.md': 'repository\n' }];
  const SEEN = ['--where', 'GET /api/upcoming', 'the list carries a count'];

  function onBranch(branch: string): Repository {
    const repository = createRepository(ONE_COMMIT);
    repository.git('switch', '-q', '-c', branch);
    return repository;
  }

  it("appends what was seen and where to the branch's own log, staged from its first line so git stash still works", () => {
    const repository = onBranch('claude/some-feature');

    expect(repository.kaizen(repository.directory, 'log', ...SEEN).status).toBe(0);
    const log = readFileSync(join(repository.directory, FRICTION_LOG), 'utf8');
    expect(log).toMatch(/^# Friction log of claude\/some-feature\n/);
    expect(log).toMatch(
      /^- \[[^\]]+\] `main` the list carries a count \(where: GET \/api\/upcoming\)$/m,
    );
    expect(repository.git('status', '--porcelain', '--untracked-files=no')).toBe(
      `AM ${FRICTION_LOG}\n`,
    );
    expect(() => repository.git('stash', 'push', '-u', '-q')).not.toThrow();
  });

  it('refuses on main, where no pull request would carry the line, and logs nothing', () => {
    const repository = createRepository(ONE_COMMIT);

    expect(repository.kaizen(repository.directory, 'log', ...SEEN).status).toBe(1);
    expect(repository.git('status', '--porcelain')).toBe('');
  });

  it('refuses a line that does not say where it was seen, and logs nothing', () => {
    const repository = onBranch('claude/some-feature');

    expect(repository.kaizen(repository.directory, 'log', 'the list carries a count').status).toBe(
      1,
    );
    expect(existsSync(join(repository.directory, FRICTION_LOG))).toBe(false);
  });

  it.each([
    ['--from', ['--from', 'agent', ...SEEN], '`agent` the list carries a count'],
    ['--where', SEEN, '`main` the list carries a count'],
  ])(
    'logs a line that starts at %s, the form agents copy from older briefs',
    (_, command, line) => {
      const repository = onBranch('claude/some-feature');

      expect(repository.kaizen(repository.directory, ...command).status).toBe(0);
      expect(readFileSync(join(repository.directory, FRICTION_LOG), 'utf8')).toContain(line);
    },
  );

  it.each([['list'], ['list', '--where', 'here', 'a sentence']])(
    'refuses %s as a subcommand, so a typo never becomes a line',
    (...command) => {
      const repository = onBranch('claude/some-feature');

      expect(repository.kaizen(repository.directory, ...command).status).toBe(1);
      expect(repository.git('status', '--porcelain')).toBe('');
    },
  );

  it("writes a worktree agent's line into the log of the checkout it came from, never a file of its throwaway branch", () => {
    const repository = onBranch('claude/some-feature');
    const worktree = join(repository.directory, 'agent-worktree');
    repository.git('worktree', 'add', '-q', '-b', 'worktree-agent-x', worktree);

    expect(repository.kaizen(worktree, 'log', '--from', 'agent', ...SEEN).status).toBe(0);
    expect(readFileSync(join(repository.directory, FRICTION_LOG), 'utf8')).toContain(
      '`agent` the list carries a count',
    );
    expect(existsSync(join(worktree, 'docs/kaizen/worktree-agent-x.md'))).toBe(false);
  });

  it("writes an agent's line into the session's own worktree when the main checkout is on main", () => {
    const repository = createRepository(ONE_COMMIT);
    const session = join(repository.directory, 'session-worktree');
    const agent = join(repository.directory, 'agent-worktree');
    repository.git('worktree', 'add', '-q', '-b', 'claude/some-feature', session);
    repository.git('worktree', 'add', '-q', '-b', 'worktree-agent-x', agent);

    expect(repository.kaizen(agent, 'log', '--from', 'agent', ...SEEN).status).toBe(0);
    expect(readFileSync(join(session, FRICTION_LOG), 'utf8')).toContain(
      '`agent` the list carries a count',
    );

    repository.git('worktree', 'add', '-q', '-b', 'claude/another', join(session, 'another'));
    expect(repository.kaizen(agent, 'log', '--from', 'agent', ...SEEN).status).toBe(1);
  });

  it("writes a validator's line from a worktree on no branch into the log of the checkout it came from", () => {
    const repository = onBranch('claude/some-feature');
    const worktree = join(repository.directory, 'validator-worktree');
    repository.git('worktree', 'add', '-q', '--detach', worktree);

    expect(repository.kaizen(worktree, 'log', '--from', 'validator', ...SEEN).status).toBe(0);
    expect(readFileSync(join(repository.directory, FRICTION_LOG), 'utf8')).toContain(
      '`validator` the list carries a count',
    );
  });
});

describe('the git hooks that log their own refusals', () => {
  it.each(['.husky/commit-msg', '.husky/pre-push'])('%s says where with --where', (hook) => {
    const source = readFileSync(resolve(import.meta.dirname, '..', hook), 'utf8');
    const calls = source
      .split('\n')
      .filter((line) => line.includes('scripts/kaizen.sh log --from'));
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(call).toContain('--where');
  });
});
