import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { ghPrCreate } from './gh-pr-create.core.ts';

const SHORT_BODY = 'Adds a page.';
const LONG_BODY = 'word '.repeat(60).trim();

function buildWorld(files: Readonly<Record<string, string>> = {}): HookWorld {
  return {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: (path) => files[path] ?? null,
    run: () => ({ status: 0, stdout: '', stderr: '' }),
  };
}

function buildInput(command: unknown, cwd?: string): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command },
    ...(cwd === undefined ? {} : { cwd }),
  };
}

function readLines(command: string, world: HookWorld): readonly string[] {
  const verdict = ghPrCreate.run(buildInput(command, '/work'), world);
  return verdict.kind === 'refuse' ? verdict.lines : [];
}

function composeOpenPrLines(reason: string): string[] {
  return [
    `[open-pr] ${reason}`,
    '[open-pr] Fill .claude/skills/open-pr/template.md into the body file you post, and check it with',
    "[open-pr]   node_modules/.bin/tsx scripts/pr/check-pr-body.ts <body.md> --title '<title>'",
  ];
}

const buildCheckouts = (dirty: string): HookWorld => ({
  ...buildWorld(),
  run: (_command, args) => {
    const folder = args[0] === '-C' ? args[1] : '/main';
    const isStatus = args.includes('status');
    const status = folder === dirty ? ' M a.ts\n' : '';
    return { status: 0, stdout: isStatus ? status : `${folder}\n`, stderr: '' };
  },
});

// @FollowsBlueprint test-pure-unit
describe('ghPrCreate', () => {
  it('answers Bash and every MCP pull request write, like its settings matcher', () => {
    expect(ghPrCreate.tools?.test('Bash')).toBe(true);
    expect(ghPrCreate.tools?.test('mcp__github__create_pull_request')).toBe(true);
    expect(ghPrCreate.tools?.test('mcp__github__update_pull_request')).toBe(true);
  });

  it.each([
    ['no command', ''],
    ['a command that is not text', 3],
    ['another command', 'gh pr view 3'],
    ['a heredoc body naming it', "cat > notes.md <<'EOF'\ngh pr create\nEOF"],
    ['a merge', 'gh pr merge 3'],
    ['a read of a pull request', 'gh api repos/o/r/pulls/3 --jq .body'],
    ['an update that leaves the body alone', 'gh api repos/o/r/pulls/3 -X PATCH -f title=t'],
  ])('passes %s', (_shape, command) => {
    expect(ghPrCreate.run(buildInput(command), buildWorld())).toBe(PASS);
  });

  it('passes a call with no input', () => {
    expect(ghPrCreate.run({ hook_event_name: 'PreToolUse', tool_name: 'Bash' }, buildWorld())).toBe(
      PASS,
    );
  });

  it('refuses a pull request without a body', () => {
    const reason = 'the pull request carries no body, and one without a body is rejected.';

    expect(ghPrCreate.run(buildInput('gh pr create --title t'), buildWorld())).toEqual({
      kind: 'refuse',
      rule: 'open-pr',
      summary: `refused a pull request body: ${reason}`,
      lines: composeOpenPrLines(reason),
    });
  });

  it('refuses a body it cannot read before the command runs, with the reason the parser gives', () => {
    expect(readLines('gh pr create --body-file $BODY', buildWorld())).toEqual(
      composeOpenPrLines(
        "--body-file is a shell expansion, $BODY, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path",
      ),
    );
  });

  it('refuses a REST create whose body is outside the budget, the form sessions use since the MCP server retired', () => {
    const world = buildWorld({ '/work/body.md': LONG_BODY });

    const [first] = readLines(
      'gh api repos/{owner}/{repo}/pulls -X POST -f head=h -f base=main -F body=@body.md',
      world,
    );

    expect(first).toMatch(/^\[open-pr\] the pull request is outside the budget: /u);
  });

  it('refuses a REST create with no body, and a REST update whose new body is outside the budget', () => {
    expect(readLines('gh api repos/o/r/pulls -f head=h', buildWorld())).toHaveLength(3);
    expect(
      readLines(`gh api repos/o/r/pulls/3 -X PATCH -f body='${LONG_BODY}'`, buildWorld()),
    ).toHaveLength(3);
  });

  it('checks the body of an MCP create and update, which it used to leave to the body hook', () => {
    const create: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'mcp__github__create_pull_request',
      tool_input: { owner: 'o', repo: 'r', head: 'h', base: 'main', body: LONG_BODY },
    };
    const update: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'mcp__github__update_pull_request',
      tool_input: { owner: 'o', repo: 'r', pullNumber: 3, body: SHORT_BODY },
    };

    expect(ghPrCreate.run(create, buildWorld()).kind).toBe('refuse');
    expect(ghPrCreate.run(update, buildWorld())).toBe(PASS);
  });

  it('reads a relative --body-file from the call directory, and from the project without one', () => {
    const fromCall = buildWorld({ '/work/body.md': `${SHORT_BODY}\n\n` });
    const fromProject = buildWorld({ '/repository/body.md': SHORT_BODY });

    expect(ghPrCreate.run(buildInput('gh pr create --body-file=body.md', '/work'), fromCall)).toBe(
      PASS,
    );
    expect(ghPrCreate.run(buildInput('gh pr create --body-file body.md'), fromProject)).toBe(PASS);
  });

  it('reads a body file whose trailing newlines the budget does not count', () => {
    const world = buildWorld({ '/repository/body.md': `${SHORT_BODY}\n\n\n` });

    expect(ghPrCreate.run(buildInput('gh pr create --body-file body.md'), world)).toBe(PASS);
  });

  it('reads the --body-file of a command spread over several lines from its own line', () => {
    const world = buildWorld({ '/repository/body.md': SHORT_BODY });

    expect(ghPrCreate.run(buildInput('git push &&\ngh pr create --body-file body.md'), world)).toBe(
      PASS,
    );
  });

  it('refuses a --body-file whose content is outside the budget', () => {
    const world = buildWorld({ '/work/body.md': LONG_BODY });

    const [first] = readLines('gh pr create --body-file body.md', world);

    expect(first).toMatch(/^\[open-pr\] the pull request is outside the budget: /u);
  });

  it('refuses a body outside the budget with the checker report', () => {
    const [first] = readLines(`gh pr create --body "${LONG_BODY}"`, buildWorld());

    expect(first).toMatch(
      /^\[open-pr\] the pull request is outside the budget: \[pr-body\] Description: \d+ countable chars, limit 200\n\[pr-body\] 1 violation\(s\) in the title and body$/u,
    );
  });

  it('checks the title a pull request is posted with, by REST and by porcelain', () => {
    const world = buildWorld({ '/work/body.md': SHORT_BODY });
    const longTitle = 'word '.repeat(20).trim();

    for (const command of [
      `gh api repos/o/r/pulls -X POST -f head=h -f title='${longTitle}' -F body=@body.md`,
      `gh pr create -t '${longTitle}' --body-file body.md`,
    ]) {
      expect(readLines(command, world)[0]).toMatch(
        /\[pr-body\] Title: \d+ countable chars, limit 72/u,
      );
    }
  });

  it('reads a single-quoted --body when no double-quoted one is on the line', () => {
    expect(readLines(`gh pr create --body '${LONG_BODY}'`, buildWorld())).toHaveLength(3);
    expect(ghPrCreate.run(buildInput(`gh pr create --body '${SHORT_BODY}'`), buildWorld())).toBe(
      PASS,
    );
  });

  it('passes a body within the budget', () => {
    expect(ghPrCreate.run(buildInput(`gh pr create --body "${SHORT_BODY}"`), buildWorld())).toBe(
      PASS,
    );
  });

  it('is judged on the checkout the command moves to, whatever the one it starts in holds', () => {
    const create = buildInput(`cd /worktree && gh pr create --body '${SHORT_BODY}'; ls`, '/main');

    expect(ghPrCreate.run(create, buildCheckouts('/main'))).toBe(PASS);
    expect(ghPrCreate.run(create, buildCheckouts('/worktree')).kind).toBe('refuse');
  });

  it('refuses a create over uncommitted changes, such as a friction line a refusal just logged', () => {
    const dirty: HookWorld = {
      ...buildWorld({ '/work/body.md': SHORT_BODY }),
      run: (command, args) => ({
        status: 0,
        stdout:
          `${command} ${args.join(' ')}` === 'git status --porcelain'
            ? ' M docs/kaizen/claude/a.md\n'
            : '',
        stderr: '',
      }),
    };
    const verdict = ghPrCreate.run(buildInput('gh pr create --body-file body.md', '/work'), dirty);
    expect(verdict.kind === 'refuse' && verdict.summary).toBe(
      'opened a pull request over uncommitted changes',
    );
    expect(readLines('gh pr create --body-file body.md', dirty)).toEqual([
      '[open-pr] A commit pushed after the pull request opens cancels its first CI run and starts another.',
      '[open-pr] Commit and push these first, in a call of their own:',
      '[open-pr]  M docs/kaizen/claude/a.md',
    ]);
    expect(readLines('gh pr edit 3 --body-file body.md', dirty)).toEqual([]);
    expect(readLines(`gh pr create --body '${LONG_BODY}'`, dirty)).toHaveLength(3);
  });
});
