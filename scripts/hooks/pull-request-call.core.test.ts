import { describe, expect, it } from 'vitest';
import type { HookInput, HookWorld } from './check.core.ts';
import {
  PULL_REQUEST_TOOLS,
  readPullRequestCall,
  runGitWhereCalled,
} from './pull-request-call.core.ts';

function buildWorld(files: Readonly<Record<string, string>> = {}): HookWorld {
  return {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: (path) => files[path] ?? null,
    run: () => ({ status: 0, stdout: '', stderr: '' }),
  };
}

function bash(command: unknown, cwd?: string): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command },
    ...(cwd === undefined ? {} : { cwd }),
  };
}

function read(command: string, files: Readonly<Record<string, string>> = {}) {
  return readPullRequestCall(bash(command, '/work'), buildWorld(files));
}

function tool(toolName: string, toolInput: Readonly<Record<string, unknown>>): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: toolName, tool_input: toolInput };
}

const OCTO = { owner: 'o', repo: 'r' } as const;

const CREATE = {
  kind: 'create',
  owner: '{owner}',
  repo: '{repo}',
  head: '',
  base: '',
  title: null,
  body: null,
} as const;

// @FollowsBlueprint test-pure-unit
describe('PULL_REQUEST_TOOLS', () => {
  it.each([
    'Bash',
    'mcp__github__create_pull_request',
    'mcp__github__update_pull_request',
    'mcp__github__merge_pull_request',
  ])('lets %s through', (name) => {
    expect(PULL_REQUEST_TOOLS.test(name)).toBe(true);
  });

  it.each(['Write', 'mcp__github__pull_request_read', 'xBash', 'Bashx'])('keeps %s out', (name) => {
    expect(PULL_REQUEST_TOOLS.test(name)).toBe(false);
  });
});

describe('readPullRequestCall on the MCP tools', () => {
  it('reads a create call field by field', () => {
    expect(
      readPullRequestCall(
        tool('mcp__github__create_pull_request', {
          owner: 'o',
          repo: 'r',
          head: 'feature',
          base: 'main',
          body: 'Adds a page.',
        }),
        buildWorld(),
      ),
    ).toEqual({
      ...CREATE,
      owner: 'o',
      repo: 'r',
      head: 'feature',
      base: 'main',
      body: { text: 'Adds a page.' },
    });
  });

  it('falls back to the gh placeholders and an absent body when a field is not text', () => {
    expect(
      readPullRequestCall(
        tool('mcp__github__create_pull_request', { owner: 1, body: 2 }),
        buildWorld(),
      ),
    ).toEqual(CREATE);
  });

  it('reads an update call with its number, given as a number or as text', () => {
    expect(
      readPullRequestCall(
        tool('mcp__github__update_pull_request', { owner: 'o', repo: 'r', pullNumber: 12 }),
        buildWorld(),
      ),
    ).toEqual({
      kind: 'update',
      owner: 'o',
      repo: 'r',
      number: '12',
      title: null,
      body: null,
    });
    expect(
      readPullRequestCall(
        tool('mcp__github__update_pull_request', { pullNumber: '13', body: 'b' }),
        buildWorld(),
      ),
    ).toEqual({
      kind: 'update',
      owner: '{owner}',
      repo: '{repo}',
      number: '13',
      title: null,
      body: { text: 'b' },
    });
  });

  it('reads a merge call, whose MCP tool takes no expected head', () => {
    expect(
      readPullRequestCall(tool('mcp__github__merge_pull_request', { pullNumber: 7 }), buildWorld()),
    ).toEqual({ kind: 'merge', owner: '{owner}', repo: '{repo}', number: '7', expectedSha: '' });
  });

  it('reads a merge call without a number as the empty number', () => {
    expect(
      readPullRequestCall(tool('mcp__github__merge_pull_request', {}), buildWorld()),
    ).toMatchObject({ kind: 'merge', number: '' });
  });

  it('reads nothing from another tool, even one carrying a pull request command', () => {
    expect(
      readPullRequestCall(tool('Write', { command: 'gh pr create --body x' }), buildWorld()),
    ).toBeNull();
    expect(
      readPullRequestCall(tool('mcp__github__pull_request_read', { pullNumber: 1 }), buildWorld()),
    ).toBeNull();
  });

  it('reads a call with no tool name or no input as nothing', () => {
    expect(readPullRequestCall({}, buildWorld())).toBeNull();
    expect(readPullRequestCall({ tool_name: 'Bash' }, buildWorld())).toBeNull();
    expect(readPullRequestCall(bash(3), buildWorld())).toBeNull();
  });
});

describe('readPullRequestCall on gh pr', () => {
  it('reads gh pr create with its head, base, repository and literal body', () => {
    expect(
      read("git push && gh pr create -R octo/borso --head feature -B main --body 'Adds a page.'"),
    ).toEqual({
      ...CREATE,
      owner: 'octo',
      repo: 'borso',
      head: 'feature',
      base: 'main',
      body: { text: 'Adds a page.' },
    });
  });

  it('reads the attached and equals forms of each flag, the last one winning', () => {
    expect(read('gh pr create --head=a --head=b -Bdev --repo=host/octo/borso -bx')).toEqual({
      ...CREATE,
      owner: 'octo',
      repo: 'borso',
      head: 'b',
      base: 'dev',
      body: { text: 'x' },
    });
  });

  it('keeps the placeholders when the repository flag names only a repository', () => {
    expect(read('gh pr create -R borso --body x')).toMatchObject({
      owner: '{owner}',
      repo: 'borso',
    });
    expect(read('gh pr create -R / --body x')).toMatchObject({ owner: '{owner}', repo: '{repo}' });
  });

  it('reads a --body-file from the call directory, and from the project without one', () => {
    expect(read('gh pr create --body-file body.md', { '/work/body.md': 'B' })).toMatchObject({
      body: { text: 'B' },
    });
    expect(
      readPullRequestCall(
        bash('gh pr create -F body.md --body ignored'),
        buildWorld({ '/repository/body.md': 'P' }),
      ),
    ).toMatchObject({ body: { text: 'P' } });
  });

  it('reads a --body-file of - from the heredoc of the same command', () => {
    expect(read("gh pr create --body-file - <<'EOF'\nFrom stdin.\nEOF")).toMatchObject({
      body: { text: 'From stdin.\n' },
    });
  });

  it('reads a --body-file the same command writes from a heredoc before the call', () => {
    const written = "mkdir -p out && cd out\ncat > body.md <<'EOF'\nWritten here.\nEOF\n";
    expect(
      read(`${written}gh pr create --body-file body.md`, { '/work/out/body.md': 'Stale.' }),
    ).toMatchObject({ body: { text: 'Written here.\n' } });
    expect(read("cat > $(mktemp) <<'EOF'\nx\nEOF\ngh pr create -F body.md")).toMatchObject({
      body: {
        unreadable: expect.stringMatching(/an earlier part of this command names: body\.md/u),
      },
    });
    expect(read("gh pr create -F body.md; cat > body.md <<'EOF'\nLate.\nEOF")).toMatchObject({
      body: {
        unreadable: expect.stringMatching(/an earlier part of this command names: body\.md/u),
      },
    });
    expect(
      read('echo text > body.md; gh pr create -F body.md', { '/work/body.md': 'Stale.' }),
    ).toMatchObject({
      body: { unreadable: expect.stringMatching(/an earlier part of this command names/u) },
    });
  });

  it('names why a body cannot be read before the command runs', () => {
    expect(read('cat b.md | gh pr create --body-file -')).toMatchObject({
      body: {
        unreadable:
          "--body-file reads standard input, which this hook sees only as a heredoc on the same command; pass a file's literal path",
      },
    });
    expect(read('gh pr create --body-file missing.md')).toMatchObject({
      body: {
        unreadable:
          '--body-file points at a path that is missing, or that an earlier part of this command names: missing.md. This hook reads it before the command runs, so write it in an earlier call and post it in a call of its own',
      },
    });
    expect(read('gh pr create --body-file $BODY')).toMatchObject({
      body: {
        unreadable:
          "--body-file is a shell expansion, $BODY, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path",
      },
    });
    expect(read('gh pr create --body "$(cat b.md)"')).toMatchObject({
      body: {
        unreadable: expect.stringMatching(/^--body is a shell expansion, \$\(cat b\.md\),/u),
      },
    });
  });

  it('reads a flag left without a value as absent', () => {
    expect(read('gh pr create --head')).toEqual(CREATE);
  });

  it('reads gh pr edit as an update of the selected number', () => {
    expect(read('gh pr edit 42 --body x')).toEqual({
      kind: 'update',
      owner: '{owner}',
      repo: '{repo}',
      number: '42',
      title: null,
      body: { text: 'x' },
    });
  });

  it.each([
    ['a bare number', 'gh pr merge --squash 12', '12'],
    ['a hash number', 'gh pr merge "#12"', '12'],
    ['a pull request URL', 'gh pr merge https://github.com/o/r/pull/12/files', '12'],
    ['a URL ending in the number', 'gh pr merge https://github.com/o/r/pull/12', '12'],
    ['a branch', 'gh pr merge feature-12', ''],
    ['nothing', 'gh pr merge --squash', ''],
    ['a number with a suffix', 'gh pr merge 12abc', ''],
    ['a number inside a word', 'gh pr merge x12', ''],
  ])('reads the number gh pr merge selects with %s', (_shape, command, number) => {
    expect(read(command)).toMatchObject({ kind: 'merge', number });
  });

  it('reads the head gh pr merge is told to expect', () => {
    expect(read('gh pr merge 3 --match-head-commit abc123')).toEqual({
      kind: 'merge',
      owner: '{owner}',
      repo: '{repo}',
      number: '3',
      expectedSha: 'abc123',
    });
  });

  it.each([
    ['from its branch', 'scripts/pr/merge-kaizen.sh', ''],
    ['by number', './scripts/pr/merge-kaizen.sh 12', '12'],
  ])('reads the kaizen merge script run %s as a merge', (_shape, command, number) => {
    expect(read(command)).toEqual({
      kind: 'merge',
      owner: '{owner}',
      repo: '{repo}',
      number,
      expectedSha: '',
    });
  });

  it.each([
    ['another script under scripts/pr', 'scripts/pr/merge-kaizen.sh.bak'],
    ['another gh pr verb', 'gh pr view 12'],
    ['another gh command that creates', 'gh repo create demo'],
    ['another binary with a pr create verb', 'hub pr create'],
    ['a bare gh', 'gh'],
    ['gh pr without a verb', 'gh pr'],
    ['a heredoc body naming it', "cat > notes.md <<'EOF'\ngh pr create\nEOF"],
    ['a quoted mention', 'echo "gh pr merge 3"'],
  ])('reads nothing from %s', (_shape, command) => {
    expect(read(command)).toBeNull();
  });
});

describe('readPullRequestCall on gh api', () => {
  it('reads a POST on the pulls collection as a create, fields from -f', () => {
    expect(
      read(
        'gh api repos/{owner}/{repo}/pulls -X POST -f head=feature -f base=main -f title=T -f "body=Line one.\nLine two."',
      ),
    ).toEqual({
      ...CREATE,
      head: 'feature',
      base: 'main',
      title: { text: 'T' },
      body: { text: 'Line one.\nLine two.' },
    });
  });

  it('reads a field as POST without -X, as gh does, and the owner and repository from the path', () => {
    expect(read('gh api repos/octo/borso/pulls --raw-field head=h')).toEqual({
      ...CREATE,
      owner: 'octo',
      repo: 'borso',
      head: 'h',
    });
  });

  it('reads every form of the path gh accepts', () => {
    for (const path of [
      '/repos/o/r/pulls',
      'repos/o/r/pulls/',
      'https://api.github.com/repos/o/r/pulls',
      'repos/o/r/pulls?per_page=1',
    ]) {
      expect(read(`gh api ${path} -X POST -f head=h`)).toMatchObject({
        kind: 'create',
        owner: 'o',
      });
    }
  });

  it('reads the method from every flag form, in any case', () => {
    for (const method of ['-X POST', '-XPOST', '--method POST', '--method=post']) {
      expect(read(`gh api repos/o/r/pulls ${method}`)).toMatchObject({ kind: 'create' });
    }
  });

  it('reads the body from a file named by -F body=@, from the call directory', () => {
    expect(
      read('gh api repos/o/r/pulls -F body=@body.md --field head=h', { '/work/body.md': 'B' }),
    ).toMatchObject({ head: 'h', body: { text: 'B' } });
  });

  it('reads -F without @ as a literal, and -f with @ as a literal', () => {
    expect(read('gh api repos/o/r/pulls -F body=plain')).toMatchObject({ body: { text: 'plain' } });
    expect(read('gh api repos/o/r/pulls -f body=@file')).toMatchObject({ body: { text: '@file' } });
    expect(read('gh api repos/o/r/pulls -fbody=attached')).toMatchObject({
      body: { text: 'attached' },
    });
  });

  it('reads no body file an earlier part of the same command names, but for the checker', () => {
    const files = { '/s/body.md': 'B' };
    const edited = 'B=/s/body.md && sed -i \'s|a|b|\' "$B" && gh api repos/o/r/pulls/3 -X PATCH';

    expect(read(`${edited} -F body=@"$B"`, files)).toMatchObject({
      body: {
        unreadable: expect.stringMatching(
          /^the body field points at a path that is missing, or that an earlier part of this command names: \/s\/body\.md\. .* post it in a call of its own$/u,
        ),
      },
    });
    expect(
      read('cd /s && cp draft.md body.md && gh pr create --body-file body.md', files),
    ).toMatchObject({
      body: { unreadable: expect.stringMatching(/command names: body\.md\./u) },
    });
    expect(
      read(
        'pnpm exec tsx scripts/pr/check-pr-body.ts /s/body.md && gh pr create -F /s/body.md',
        files,
      ),
    ).toMatchObject({ body: { text: 'B' } });
    expect(read('cat other.md; gh pr create -F /s/body.md', files)).toMatchObject({
      body: { text: 'B' },
    });
  });

  it('reads a body file named through a variable the same command assigned', () => {
    expect(
      read('B=/s/body.md && gh api repos/o/r/pulls -F body=@$B', { '/s/body.md': 'B' }),
    ).toMatchObject({ body: { text: 'B' } });
  });

  it('reads -F body=@- from the heredoc of the same command', () => {
    expect(read("gh api repos/o/r/pulls -F body=@- <<'EOF'\nB\nEOF")).toMatchObject({
      body: { text: 'B\n' },
    });
  });

  it('names a body field that is a shell expansion or a missing file', () => {
    expect(read('gh api repos/o/r/pulls -f body="$(cat b.md)"')).toMatchObject({
      body: { unreadable: expect.stringMatching(/^the body field is a shell expansion, \$\(cat/u) },
    });
    expect(read('gh api repos/o/r/pulls -F body=@gone.md')).toMatchObject({
      body: {
        unreadable: expect.stringMatching(
          /^the body field points at a path that is missing, or that an earlier part of this command names: gone\.md\./u,
        ),
      },
    });
  });

  it('names the directory a cd moved a create call to, where its checkout is another worktree', () => {
    const create = 'gh api repos/o/r/pulls -f head=h';
    const moved = readPullRequestCall(
      bash(`cd /worktrees/sweep && ${create}`, '/work'),
      buildWorld(),
    );
    const git = (command: string) => {
      const asked: string[][] = [];
      const world: HookWorld = {
        ...buildWorld(),
        run: (name, args) => {
          asked.push([name, ...args]);
          return { status: 0, stdout: '', stderr: '' };
        },
      };
      const call = readPullRequestCall(bash(command, '/work'), world);
      runGitWhereCalled(call?.kind === 'create' ? call : {}, world)(['status']);
      return asked;
    };

    expect(moved).toMatchObject({ kind: 'create', directory: '/worktrees/sweep' });
    expect(read(`cd pr && ${create}`)).toMatchObject({ directory: '/work/pr' });
    expect(read(create)).not.toHaveProperty('directory');
    expect(
      read('cd /worktrees/sweep && gh api repos/o/r/pulls/9 -X PATCH -f body=B'),
    ).not.toHaveProperty('directory');
    expect(git(`cd /worktrees/sweep && ${create}`)).toEqual([
      ['git', '-C', '/worktrees/sweep', 'status'],
    ]);
    expect(git(create)).toEqual([['git', 'status']]);
  });

  it('reads a body path from the directory a cd earlier in the command moved to', () => {
    expect(
      read('cd pr && gh api repos/o/r/pulls -F body=@body.md', { '/work/pr/body.md': 'B' }),
    ).toMatchObject({ body: { text: 'B' } });
    expect(
      read('cd "$DIRECTORY" && gh api repos/o/r/pulls -F body=@body.md', { '/work/body.md': 'B' }),
    ).toMatchObject({ body: { text: 'B' } });
    expect(
      read('cd && gh api repos/o/r/pulls -F body=@body.md', { '/work/body.md': 'B' }),
    ).toMatchObject({ body: { text: 'B' } });
  });

  it('matches a field by its whole name, and leaves an expanded head empty', () => {
    expect(read('gh api repos/o/r/pulls -f bodyx=1 -f head="$BRANCH"')).toEqual({
      ...CREATE,
      ...OCTO,
    });
  });

  it('reads the fields from an --input file, ignoring -f, which gh sends as a query', () => {
    expect(
      read('gh api repos/o/r/pulls --input pr.json -f body=ignored', {
        '/work/pr.json': JSON.stringify({ head: 'h', base: 'main', body: 'B', title: 3 }),
      }),
    ).toMatchObject({ kind: 'create', head: 'h', base: 'main', body: { text: 'B' } });
  });

  it('reads a field an --input object leaves out, or gives as another type, as absent', () => {
    expect(
      read('gh api repos/o/r/pulls --input pr.json', {
        '/work/pr.json': JSON.stringify({ head: 4 }),
      }),
    ).toEqual({ ...CREATE, ...OCTO });
  });

  it('reads an --input of - from the heredoc of the same command', () => {
    expect(
      read(`gh api repos/o/r/pulls/4/merge -X PUT --input - <<'EOF'\n{"sha":"abc"}\nEOF`),
    ).toEqual({ kind: 'merge', owner: 'o', repo: 'r', number: '4', expectedSha: 'abc' });
  });

  it('names an --input that cannot be read or holds no JSON object', () => {
    expect(read('gh api repos/o/r/pulls --input gone.json')).toMatchObject({
      body: {
        unreadable: expect.stringMatching(
          /^--input points at a path that is missing, or that an earlier part of this command names/u,
        ),
      },
    });
    for (const content of ['not json', '[1]', 'null', '"text"', '3']) {
      expect(read('gh api repos/o/r/pulls --input in.json', { '/work/in.json': content })).toEqual({
        ...CREATE,
        ...OCTO,
        title: { unreadable: '--input does not hold a JSON object' },
        body: { unreadable: '--input does not hold a JSON object' },
      });
    }
  });

  it('reads a PATCH on one pull request as an update, with its new title', () => {
    expect(read('gh api repos/o/r/pulls/9 -X PATCH -f title=T -f body=B')).toEqual({
      kind: 'update',
      owner: 'o',
      repo: 'r',
      number: '9',
      title: { text: 'T' },
      body: { text: 'B' },
    });
  });

  it('reads a PUT on the merge endpoint as a merge with its expected head', () => {
    expect(read('gh api repos/o/r/pulls/9/merge -X PUT -f merge_method=squash -f sha=abc')).toEqual(
      { kind: 'merge', owner: 'o', repo: 'r', number: '9', expectedSha: 'abc' },
    );
  });

  it('finds the endpoint after a flag value that is not a path', () => {
    expect(read('gh api -X PUT repos/o/r/pulls/9/merge')).toMatchObject({ kind: 'merge' });
  });

  it.each([
    ['a GET on one pull request', 'gh api repos/o/r/pulls/9'],
    ['a GET with a jq filter', 'gh api repos/o/r/pulls/9 --jq .head.sha'],
    ['an explicit GET with fields', 'gh api repos/o/r/pulls -X GET -f state=open'],
    ['a GET on the merge endpoint, which asks whether it merged', 'gh api repos/o/r/pulls/9/merge'],
    ['a GET on the collection', 'gh api "repos/o/r/pulls?state=open&per_page=100"'],
    [
      'a POST on the merge endpoint, which GitHub answers 404',
      'gh api repos/o/r/pulls/9/merge -f merge_method=squash',
    ],
    ['a PATCH on the collection', 'gh api repos/o/r/pulls -X PATCH'],
    ['a POST on one pull request', 'gh api repos/o/r/pulls/9 -f body=x'],
    ['a pull request sub-resource', 'gh api repos/o/r/pulls/9/comments -f body=x'],
    ['another endpoint', 'gh api repos/o/r/issues/9 -X PATCH -f body=x'],
    ['a path inside a field', 'gh api graphql -f query=repos/o/r/pulls'],
    ['the check runs of a commit', 'gh api repos/o/r/commits/abc/check-runs'],
    ['gh api with no path', 'gh api'],
  ])('reads nothing from %s', (_shape, command) => {
    expect(read(command)).toBeNull();
  });

  it('reads the first pull request call of a chain', () => {
    expect(
      read('gh api repos/o/r/pulls/9 --jq .head.sha && gh api repos/o/r/pulls/9/merge -X PUT'),
    ).toMatchObject({ kind: 'merge', number: '9' });
  });
});
