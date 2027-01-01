import { describe, expect, it } from 'vitest';
import type { CommandResult, HookInput, HookWorld } from '../check.core.ts';
import { PASS } from '../check.core.ts';
import {
  shouldShowScreens,
  PENDING_REASON,
  PUSH_REASON,
  readTurn,
  REASON,
  screensShown,
} from './screens-shown.core.ts';

const TRANSCRIPT = '/t/transcript.jsonl';
const OK: CommandResult = { status: 0, stdout: '', stderr: '' };

const user = (content: unknown, extra: object = {}): object => ({
  type: 'user',
  message: { content },
  ...extra,
});
const said = (...blocks: readonly unknown[]): object => ({
  type: 'assistant',
  message: { content: blocks },
});
const text = (value: unknown): object => ({ type: 'text', text: value });
const tool = (name: string, input: object = {}): object => ({ type: 'tool_use', name, input });
const toolResult = user([{ type: 'tool_result', content: 'ok' }]);
const PUSHED = said(tool('Bash', { command: 'git push origin HEAD' }));
const openedFrom = (head: string): object =>
  said(tool('mcp__github__create_pull_request', { owner: 'o', repo: 'r', head, base: 'main' }));
const OPENED = openedFrom('feature');

const PUSHED_ON_A_PULL_REQUEST = [OPENED, user('x'), PUSHED];

function lines(...rows: readonly object[]): string {
  return rows.map((row) => JSON.stringify(row)).join('\n');
}

interface WorldOptions {
  readonly transcript?: string | null;
  readonly reflog?: string;
  readonly diff?: string;
  readonly found?: string;
  readonly shown?: Readonly<Record<string, string>>;
  readonly branch?: string | null;
}

function createWorld(options: WorldOptions): { world: HookWorld; runs: string[][] } {
  const runs: string[][] = [];
  const world: HookWorld = {
    projectDirectory: '/repo',
    readEnvironment: () => undefined,
    readText: (path) => (path === TRANSCRIPT ? (options.transcript ?? null) : null),
    run: (command, args) => {
      runs.push([command, ...args]);
      if (command === 'find') return { ...OK, stdout: options.found ?? '' };
      if (args[0] === 'symbolic-ref') {
        const branch = options.branch === undefined ? 'feature' : options.branch;
        return branch === null
          ? { status: 1, stdout: '', stderr: '' }
          : { ...OK, stdout: `${branch}\n` };
      }
      if (args[0] === 'reflog') return { ...OK, stdout: options.reflog ?? '' };
      if (command === 'git' && args[0] === 'show') {
        const revisionAndPath = args[1] ?? '';
        if (options.shown === undefined) return { ...OK, stdout: `at('${revisionAndPath}');\n` };
        const shown = options.shown[revisionAndPath];
        return { status: shown === undefined ? 128 : 0, stdout: shown ?? '', stderr: '' };
      }
      return { ...OK, stdout: options.diff ?? '' };
    },
  };
  return { world, runs };
}

function judge(transcript: string | null, options: WorldOptions = {}, extra: object = {}): unknown {
  const input: HookInput = {
    hook_event_name: 'Stop',
    transcript_path: TRANSCRIPT,
    cwd: '/repo',
    ...extra,
  };
  return screensShown.run(input, createWorld({ ...options, transcript }).world);
}

function rowsOf(...rows: readonly object[]): Readonly<Record<string, unknown>>[] {
  return readTurn(lines(...rows));
}

// @FollowsBlueprint test-pure-unit
describe('readTurn keeps the rows after the last message the person typed', () => {
  it('reads a string or a list without a tool result as a turn start', () => {
    const turn = rowsOf(user('a'), said(text('one')), user([text('b')]), said(text('two')));

    expect(turn).toEqual([said(text('two'))]);
  });

  it('reads neither a tool result, a meta row nor a row with no content as a turn start', () => {
    const rows = [user('a'), toolResult, user('note', { isMeta: true }), { type: 'user' }];

    expect(rowsOf(...rows)).toHaveLength(3);
  });

  it('reads a list that holds a tool result beside other blocks as no turn start', () => {
    const mixed = user([text('b'), { type: 'tool_result', content: 'ok' }]);

    expect(rowsOf(user('a'), said(text('one')), mixed, said(text('two')))).toHaveLength(3);
  });

  it('keeps every row when no turn start is found, and splits any line break', () => {
    expect(readTurn(`${JSON.stringify(said())}\r\n\r${JSON.stringify(said())}\n  \n`)).toHaveLength(
      2,
    );
  });
});

describe('shouldShowScreens', () => {
  it('asks to show a turn that claims screens compare and shows nothing', () => {
    expect(shouldShowScreens(rowsOf(said(text('Screens match: no visible differences.'))))).toBe(
      true,
    );
  });

  it('skips a claim in quotes, in backticks, in curly quotes or in a blockquote', () => {
    const quoted = '"screens match" `pixel diff` “visible differences”\n  > screens unchanged';

    expect(shouldShowScreens(rowsOf(said(text(quoted))))).toBe(false);
  });

  it('reads a claim only at word boundaries, letters with accents included', () => {
    expect(shouldShowScreens(rowsOf(said(text('épixel diff'))))).toBe(false);
  });

  it('reads a claim that ends right where a quoted span starts', () => {
    expect(shouldShowScreens(rowsOf(said(text('screens match"x"'))))).toBe(true);
  });

  it('reads each text block as its own line, so no claim or quote spans two blocks', () => {
    expect(shouldShowScreens(rowsOf(said(text('pixel'), text(' diff'))))).toBe(false);
    expect(shouldShowScreens(rowsOf(said(text('"a'), text('screens match"'))))).toBe(true);
  });

  it('reads only the text blocks of what the assistant said', () => {
    const tagged = { type: 'tool_result', text: 'Screens match.' };
    const meta = user([text('Screens match.')], { isMeta: true });

    expect(shouldShowScreens(rowsOf(said(tagged)))).toBe(false);
    expect(shouldShowScreens(rowsOf(user('a'), meta))).toBe(false);
  });

  it('lets only a tool call that shows count as showing', () => {
    const named = { type: 'server_tool_use', name: 'Artifact', input: { file_path: 'a.html' } };

    expect(shouldShowScreens(rowsOf(said(named, text('Screens match.'))))).toBe(true);
  });

  it('skips a block that is not a dict, and a text block with no text, beside a claim', () => {
    const rows = [said(null, { type: 'text' }, text('Screens match.')), { type: 'assistant' }];

    expect(shouldShowScreens(rowsOf(...rows))).toBe(true);
  });

  it('lets a turn end that published an Artifact, sent a file or embedded an image', () => {
    const calls = [
      tool('Artifact', { file_path: 'a.html' }),
      tool('SendUserFile'),
      tool('mcp__claude-artifacts__publish_files', { title: 'a', files: [] }),
      tool('mcp__claude-artifacts__publish_version', { content: '<p>' }),
      tool('mcp__claude-artifacts__edit_version', { slug: 'a', edits: [] }),
    ];
    for (const shown of calls) {
      expect(shouldShowScreens(rowsOf(said(shown, text('Screens match.'))))).toBe(false);
    }
    expect(shouldShowScreens(rowsOf(said(text('Screens match. ![a](b.png)'))))).toBe(false);
    expect(shouldShowScreens(rowsOf(said(text('Screens match, claude.ai/code/artifact/x'))))).toBe(
      false,
    );
  });

  it('reads an artifact made from a type as empty, because the call sends no page', () => {
    for (const input of [{ slug: 'a', title: 'b' }, 'none']) {
      const created = {
        type: 'tool_use',
        name: 'mcp__claude-artifacts__create_from_type',
        input,
      };

      expect(shouldShowScreens(rowsOf(said(created, text('Screens match.'))))).toBe(true);
    }
  });

  it('declares the actions it reads back, so a session that lacks them is named', () => {
    expect(screensShown.actions).toEqual(['publish a page', 'send a file']);
  });

  it('ignores a subagent row, a user row, a block that is not a dict and another tool', () => {
    const sidechain = { ...said(text('Screens match.')), isSidechain: true };
    const rows = [sidechain, toolResult, said('screens match', tool('Bash', { command: 'ls' }))];

    expect(shouldShowScreens(rowsOf(...rows))).toBe(false);
  });

  it('reads a text block with no text, and a message with no content, as empty', () => {
    const rows = [
      said({ type: 'text' }),
      { type: 'assistant', message: {} },
      { type: 'assistant' },
    ];

    expect(shouldShowScreens(rowsOf(...rows))).toBe(false);
  });

  it('reads content that is a string or a dict as holding no block', () => {
    const rows = [
      { type: 'assistant', message: { content: 'screens match' } },
      { type: 'assistant', message: { content: { a: 'screens match' } } },
    ];

    expect(shouldShowScreens(rowsOf(...rows))).toBe(false);
  });
});

describe('screensShown', () => {
  it('blocks a turn that describes screens it never showed', () => {
    expect(judge(lines(user('x'), said(text('Pixel diffs are zero.'))))).toEqual({
      kind: 'block',
      reason: REASON,
    });
  });

  it('blocks a push to an open pull request while screenshots wait in a pending upload folder', () => {
    const found = [
      '/repo/docs/features/app/feat/validation/.pending-upload/.hidden/shot.png',
      '/repo/docs/features/app/feat/validation/.pending-upload/run/shot.png',
    ].join('\n');

    expect(judge(lines(OPENED, user('x'), PUSHED), { found })).toEqual({
      kind: 'block',
      reason: PENDING_REASON,
    });
  });

  it('lets a push end when the pull request opened earlier in the session is another branch, whose screenshots a running validator may still be writing', () => {
    const found = '/repo/docs/features/a/b/validation/.pending-upload/r/s.png';

    expect(judge(lines(OPENED, user('x'), PUSHED), { found, branch: 'other' })).toBe(PASS);
    expect(judge(lines(OPENED, user('x'), PUSHED), { found, branch: null })).toBe(PASS);
  });

  it('lets a push end before any pull request exists, since the upload needs its number', () => {
    const found = '/repo/docs/features/a/b/validation/.pending-upload/r/s.png';

    expect(judge(lines(user('x'), PUSHED), { found })).toBe(PASS);
  });

  it('looks for pending screenshots under the current folder when no cwd is given', () => {
    const fake = createWorld({ transcript: lines(OPENED, user('x'), PUSHED) });
    screensShown.run({ hook_event_name: 'Stop', transcript_path: TRANSCRIPT }, fake.world);

    expect(fake.runs.find((run) => run[0] === 'find')).toEqual([
      'find',
      '-L',
      './docs/features',
      '-mindepth',
      '6',
      '-maxdepth',
      '6',
    ]);
  });

  it('blocks the turn that opens the pull request while screenshots wait', () => {
    const opened = OPENED;
    const found = '/repo/docs/features/a/b/validation/.pending-upload/r/s.png';

    expect(judge(lines(opened), { found })).toEqual({ kind: 'block', reason: PENDING_REASON });
  });

  it('blocks the turn that opens the pull request with REST while screenshots wait, the form sessions use since the MCP server retired', () => {
    const opened = said(
      tool('Bash', { command: 'gh api repos/o/r/pulls -X POST -f head=o:feature -f body=b' }),
    );
    const found = '/repo/docs/features/a/b/validation/.pending-upload/r/s.png';

    expect(judge(lines(opened), { found })).toEqual({ kind: 'block', reason: PENDING_REASON });
    expect(judge(lines(opened, user('x'), PUSHED), { found })).toEqual({
      kind: 'block',
      reason: PENDING_REASON,
    });
  });

  it('reads no pull request opened from a read, a malformed block or a call without input', () => {
    const found = '/repo/docs/features/a/b/validation/.pending-upload/r/s.png';
    const read = said(
      'not a block',
      { type: 'text', text: 'gh api repos/o/r/pulls -X POST' },
      tool('Bash', { command: 'gh api repos/o/r/pulls/3' }),
      { type: 'tool_use', name: 'Bash', input: 'gh api repos/o/r/pulls -X POST' },
      {
        type: 'text',
        name: 'Bash',
        input: { command: 'gh api repos/o/r/pulls -f head=feature -f body=b' },
      },
      { type: 'tool_use' },
    );

    expect(judge(lines(read, user('x'), PUSHED), { found })).toBe(PASS);
  });

  it('blocks a push whose last move of the pushed branch touched a site source', () => {
    const options = {
      reflog: 'new\n\nold\n',
      diff: 'README.md\napps/pragma/site/src/a.tsx\n',
      shown: { 'new:apps/pragma/site/src/a.tsx': 'export const a = 2;\n' },
    };
    const fake = createWorld({ ...options, transcript: lines(...PUSHED_ON_A_PULL_REQUEST) });

    expect(
      screensShown.run({ hook_event_name: 'Stop', transcript_path: TRANSCRIPT }, fake.world),
    ).toEqual({ kind: 'block', reason: PUSH_REASON });
    expect(fake.runs).toEqual([
      ['git', 'symbolic-ref', '--quiet', '--short', 'HEAD'],
      ['find', '-L', './docs/features', '-mindepth', '6', '-maxdepth', '6'],
      ['git', 'reflog', '--format=%H', '-n', '2', 'refs/remotes/origin/feature'],
      ['git', 'diff', '--name-only', 'old', 'new'],
      ['git', 'show', 'new:apps/pragma/site/src/a.tsx'],
      ['git', 'show', 'old:apps/pragma/site/src/a.tsx'],
      ['git', 'show', 'origin/main:apps/pragma/site/src/a.tsx'],
    ]);
  });

  it('does not take a push named in a tool result for one the assistant sent', () => {
    const read = user([{ type: 'tool_result', content: 'run git push' }]);
    const site = 'apps/pragma/site/src/a.tsx';

    expect(judge(lines(OPENED, user('x'), read), { reflog: 'new old', diff: site })).toBe(PASS);
  });

  it('lets a changed screen be pushed before the branch has a pull request to show it on', () => {
    const site = 'apps/pragma/site/src/a.tsx';

    expect(judge(lines(PUSHED), { reflog: 'new old', diff: site })).toBe(PASS);
  });

  it('blocks a screen change main does not hold, and a screen the branch deleted', () => {
    const site = 'apps/pragma/site/src/a.tsx';
    const changed = {
      [`old:${site}`]: 'export const a = 1;\n',
      [`new:${site}`]: 'export const a = 2;\n',
      [`origin/main:${site}`]: 'export const a = 1;\n',
    };
    const deleted = {
      [`old:${site}`]: 'export const a = 1;\n',
      [`origin/main:${site}`]: 'export const a = 1;\n',
    };

    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), { reflog: 'new old', diff: site, shown: changed }),
    ).toEqual({
      kind: 'block',
      reason: PUSH_REASON,
    });
    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), { reflog: 'new old', diff: site, shown: deleted }),
    ).toEqual({
      kind: 'block',
      reason: PUSH_REASON,
    });
  });

  it('blocks a push that adds a screen file, even one holding a comment alone', () => {
    const site = 'apps/pragma/site/src/a.tsx';

    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), {
        reflog: 'new old',
        diff: site,
        shown: { [`new:${site}`]: '// one\n' },
      }),
    ).toEqual({ kind: 'block', reason: PUSH_REASON });
  });

  it('lets a push end whose screen change only came from merging main', () => {
    const site = 'apps/pragma/site/src/a.tsx';
    const shown = {
      [`old:${site}`]: 'export const a = 1;\n',
      [`new:${site}`]: 'export const a = 2;\n',
      [`origin/main:${site}`]: 'export const a = 2;\n',
    };

    const deletedOnMain = { [`old:${site}`]: 'export const a = 1;\n' };

    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), { reflog: 'new old', diff: site, shown }),
    ).toBe(PASS);
    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), {
        reflog: 'new old',
        diff: site,
        shown: deletedOnMain,
      }),
    ).toBe(PASS);
  });

  it('lets a push end that touched no site source, or has not two upstream moves', () => {
    const site = 'apps/a/site/src/x.ts';

    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), { reflog: 'new old', diff: 'apps/a/api/src/x.ts' }),
    ).toBe(PASS);
    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), {
        reflog: 'new old',
        diff: 'apps/a/site/src/x/INVARIANTS.md',
      }),
    ).toBe(PASS);
    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), {
        reflog: 'new old',
        diff: 'apps/a/site/src/x.test.tsx',
      }),
    ).toBe(PASS);
    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), {
        reflog: 'new old',
        diff: 'apps/a/site/src/x.test.ts',
      }),
    ).toBe(PASS);
    expect(judge(lines(...PUSHED_ON_A_PULL_REQUEST), { reflog: '', diff: site })).toBe(PASS);
    expect(judge(lines(...PUSHED_ON_A_PULL_REQUEST), { reflog: 'one', diff: site })).toBe(PASS);
    expect(judge(lines(...PUSHED_ON_A_PULL_REQUEST), { reflog: 'a b c', diff: site })).toBe(PASS);
  });

  it('reads the pushed branch, never the upstream a restart from main left set, and lets a detached head end', () => {
    const fake = createWorld({
      transcript: lines(openedFrom('claude/x'), user('x'), PUSHED),
      branch: 'claude/x',
      reflog: 'a b',
    });
    screensShown.run({ hook_event_name: 'Stop', transcript_path: TRANSCRIPT }, fake.world);

    expect(fake.runs.at(-2)).toEqual([
      'git',
      'reflog',
      '--format=%H',
      '-n',
      '2',
      'refs/remotes/origin/claude/x',
    ]);
    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), {
        branch: null,
        reflog: 'new old',
        diff: 'apps/a/site/src/x.ts',
      }),
    ).toBe(PASS);
  });

  it('lets a push end whose site change rewords a comment and nothing else', () => {
    const site = 'apps/pragma/site/src/a.tsx';
    const shown = {
      [`old:${site}`]: '// one\nexport const a = 1;\n',
      [`new:${site}`]: '// two\nexport const a = 1;\n',
    };

    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), { reflog: 'new old', diff: site, shown }),
    ).toBe(PASS);
    expect(
      judge(lines(...PUSHED_ON_A_PULL_REQUEST), {
        reflog: 'new old',
        diff: site,
        shown: { ...shown, [`new:${site}`]: 'export const a = 2;\n' },
      }),
    ).toEqual({ kind: 'block', reason: PUSH_REASON });
  });

  it('lets a push end that posted screenshots, and a turn that pushed nothing', () => {
    const shown = said(tool('Bash', { command: 'git push && ls screenshots/pr-1' }));

    expect(judge(lines(shown), { reflog: 'a b', diff: 'apps/a/site/src/x.ts' })).toBe(PASS);
    expect(judge(lines(said(text('done'))))).toBe(PASS);
  });

  it('looks for no pending screenshot in a turn that neither pushed nor opened a pull request', () => {
    const found = '/repo/docs/features/a/b/validation/.pending-upload/r/s.png';

    expect(judge(lines(said(text('done'))), { found })).toBe(PASS);
  });

  it('lets the turn end when the stop hook already blocked it once', () => {
    expect(judge(lines(said(text('Screens match.'))), {}, { stop_hook_active: true })).toBe(PASS);
  });

  it('lets the turn end with no transcript, or one it cannot read', () => {
    const input: HookInput = { hook_event_name: 'Stop' };

    expect(screensShown.run(input, createWorld({}).world)).toBe(PASS);
    expect(judge(null)).toBe(PASS);
  });

  it('reads no transcript when the input names none', () => {
    const read: string[] = [];
    const world: HookWorld = {
      ...createWorld({}).world,
      readText: (path) => {
        read.push(path);
        return lines(said(text('Screens match.')));
      },
    };

    expect(screensShown.run({ hook_event_name: 'Stop' }, world)).toBe(PASS);
    expect(read).toEqual([]);
  });

  it('lets the turn end on any transcript it cannot parse, as the old hook did on any error', () => {
    expect(judge('{"type":')).toBe(PASS);
    expect(judge('[1]')).toBe(PASS);
    expect(judge(lines({ type: 'assistant', message: 'x' }))).toBe(PASS);
    expect(judge(lines({ type: 'assistant', message: { content: 3 } }))).toBe(PASS);
    expect(judge(lines(said(text(3))))).toBe(PASS);
  });

  it('lets the turn end on a malformed row even beside a claim', () => {
    const claim = said(text('Screens match.'));

    expect(judge(lines(claim))).toEqual({ kind: 'block', reason: REASON });
    expect(judge(`${lines(claim)}\n1`)).toBe(PASS);
    expect(judge(lines(user('a'), claim, { type: 'user', message: 'x' }))).toBe(PASS);
    expect(judge(lines(claim, said(text(3))))).toBe(PASS);
    expect(judge(lines(claim, { type: 'assistant', message: { content: 3 } }))).toBe(PASS);
  });

  it('reads an assistant message without content, or with a string or a dict, beside a claim', () => {
    const claim = said(text('Screens match.'));
    const block = { kind: 'block', reason: REASON };

    expect(judge(lines(claim, { type: 'assistant', message: {} }))).toEqual(block);
    expect(judge(lines(claim, { type: 'assistant', message: { content: 'x' } }))).toEqual(block);
    expect(judge(lines(claim, { type: 'assistant', message: { content: { a: 1 } } }))).toEqual(
      block,
    );
  });
});
