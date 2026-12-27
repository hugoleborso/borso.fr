import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS, refuse } from '../check.core.ts';
import { agentAfterRoute } from './agent-after-route.core.ts';

interface WorldSetup {
  readonly transcript?: string;
  readonly addedSpecs?: string;
  readonly untrackedSpecs?: string;
  readonly changedApps?: string;
}

const SPEC_DIFF = 'diff --name-only --diff-filter=A origin/main -- docs/features/*/*/spec/spec.md';
const SPEC_DIFF_SINCE_FORK =
  'diff --name-only --diff-filter=A --merge-base origin/main -- docs/features/*/*/spec/spec.md';
const SPEC_UNTRACKED = 'ls-files --others --exclude-standard -- docs/features/*/*/spec/spec.md';
const APP_STATUS = 'status --porcelain -- apps/';

function fakeWorld({
  transcript,
  addedSpecs = '',
  untrackedSpecs = '',
  changedApps = ' M apps/pragma/a.ts\n',
}: WorldSetup): HookWorld {
  const outputs: Readonly<Record<string, string>> = {
    [SPEC_DIFF]: addedSpecs,
    [SPEC_DIFF_SINCE_FORK]: addedSpecs,
    [SPEC_UNTRACKED]: untrackedSpecs,
    [APP_STATUS]: changedApps,
  };
  return {
    projectDirectory: '/repo',
    readEnvironment: () => undefined,
    readText: (path) => (path === '/t.jsonl' ? (transcript ?? null) : null),
    run: (command, args) => ({
      status: 0,
      stdout: command === 'git' ? (outputs[args.join(' ')] ?? '') : '',
      stderr: '',
    }),
  };
}

const APP_EDIT: HookInput = {
  hook_event_name: 'PostToolUse',
  tool_name: 'Bash',
  tool_input: { command: "python3 - <<'EOF'" },
  transcript_path: '/t.jsonl',
};

const run = (transcript: string) => agentAfterRoute.run(APP_EDIT, fakeWorld({ transcript }));

const NOT_ROUTED = fakeWorld({ transcript: '{"type":"user"}' });

// @FollowsBlueprint test-pure-unit
describe('agentAfterRoute', () => {
  it('fires after the shell and the file-writing tools', () => {
    for (const tool of ['Bash', 'Write', 'Edit', 'MultiEdit']) {
      expect(agentAfterRoute.tools?.test(tool)).toBe(true);
    }
    for (const tool of ['Agent', 'Editor', 'AWrite', 'Read']) {
      expect(agentAfterRoute.tools?.test(tool)).toBe(false);
    }
  });

  it('refuses once an app file changed before /route, however it was written', () => {
    expect(agentAfterRoute.run(APP_EDIT, NOT_ROUTED)).toEqual(
      refuse('agent-after-route', 'apps/pragma/a.ts changed before /route ran', [
        'This session has not run /route, and its branch adds no spec.md.',
        'Size the work before the first change to an app: run /route. A one-file fix comes back Tier 0.',
        'A Tier 2 feature shows the operator mockups and a spec before any code.',
      ]),
    );
    const untracked = fakeWorld({ changedApps: '?? apps/talos/n.ts\n M apps/b.ts\n' });
    expect(agentAfterRoute.run(APP_EDIT, untracked)).toEqual(
      expect.objectContaining({ summary: 'apps/talos/n.ts changed before /route ran' }),
    );
  });

  it('refuses a subagent too, while neither it nor its session ran /route', () => {
    const agent = { ...APP_EDIT, agent_id: 'a1', agent_type: 'general-purpose' };
    expect(agentAfterRoute.run(agent, NOT_ROUTED).kind).toBe('refuse');
  });

  it('reads the transcript of the subagent, where its own /route is written', () => {
    const own = '/s/subagents/workflows/w1/agent-a1.jsonl';
    const calls: string[] = [];
    const worldWith = (transcript: string, found: string): HookWorld => ({
      ...NOT_ROUTED,
      readText: (path) => (path === own ? transcript : null),
      run: (command, args) => {
        if (command !== 'find') return NOT_ROUTED.run(command, args);
        calls.push(args.join(' '));
        return { status: 0, stdout: found, stderr: '' };
      },
    });
    const agent = { ...APP_EDIT, transcript_path: '/a.jsonl.d/s.jsonl', agent_id: 'a1' };

    expect(agentAfterRoute.run(agent, worldWith('"skill":"route"', `${own}\n`))).toBe(PASS);
    expect(calls).toEqual(['/a.jsonl.d/s/subagents -name agent-a1.jsonl']);
    expect(agentAfterRoute.run(agent, worldWith('"skill":"x"', `${own}\n`)).kind).toBe('refuse');
    expect(agentAfterRoute.run(agent, worldWith('"skill":"route"', '')).kind).toBe('refuse');
    expect(agentAfterRoute.run(agent, worldWith('"skill":"route"', '/gone')).kind).toBe('refuse');
    expect(
      agentAfterRoute.run({ ...agent, agent_id: '' }, worldWith('"skill":"route"', own)).kind,
    ).toBe('refuse');
  });

  it.each(['technical-validator', 'visual-validator'])(
    'passes a %s, which has no Skill tool and hands no application file back',
    (agentType) => {
      const validator = { ...APP_EDIT, agent_id: 'a1', agent_type: agentType };
      expect(agentAfterRoute.run(validator, NOT_ROUTED)).toBe(PASS);
    },
  );

  it('passes while no file under apps/ has changed', () => {
    expect(agentAfterRoute.run(APP_EDIT, fakeWorld({ changedApps: '' }))).toBe(PASS);
  });

  it('passes once the transcript shows a framing skill called or typed', () => {
    const called = fakeWorld({ transcript: '{"name":"Skill","input":{"skill":"route"}}' });
    const calledSpaced = fakeWorld({ transcript: '"skill": "specification"' });
    const typed = fakeWorld({ transcript: '<command-name>/after-task-kaizen</command-name>' });

    expect(agentAfterRoute.run(APP_EDIT, called)).toBe(PASS);
    expect(agentAfterRoute.run(APP_EDIT, calledSpaced)).toBe(PASS);
    expect(agentAfterRoute.run(APP_EDIT, typed)).toBe(PASS);
  });

  it('asks again for what changes after the session merged a pull request, until a skill frames it', () => {
    const routed = '{"name":"Skill","input":{"skill":"route"}}\n';
    const merged =
      '{"name":"Bash","input":{"command":"gh api repos/o/r/pulls/588/merge -X PUT"}}\n';

    expect(run(routed + merged).kind).toBe('refuse');
    expect(run(routed + merged + merged.replace('588', '591')).kind).toBe('refuse');
    expect(run(routed + merged + routed)).toBe(PASS);
    expect(run(merged + routed + merged + routed)).toBe(PASS);
    expect(run(`${routed}{"command":"gh api -X PUT repos/o/r/pulls/588/merged"}`)).toBe(PASS);
    expect(run(`${routed}{"text":"gh api -X PUT repos/o/r/pulls/588/merge"}`)).toBe(PASS);
  });

  it.each([
    'gh api -X PUT -H "Accept: x" repos/o/r/pulls/588/merge',
    'gh api -XPUT repos/o/r/pulls/588/merge',
    'gh api --method=PUT repos/o/r/pulls/588/merge',
    'gh api repos/o/r/pulls/588/merge --method PUT -f merge_method="squash"',
  ])('counts a merge whatever its flags and quotes: %s', (command) => {
    const routed = '{"name":"Skill","input":{"skill":"route"}}\n';

    expect(run(routed + JSON.stringify({ name: 'Bash', input: { command } })).kind).toBe('refuse');
  });

  it.each([
    'gh api repos/o/r/pulls/588/merge',
    'gh api -X GET repos/o/r/pulls/588/merge',
    'gh api -X PUTS repos/o/r/pulls/588/merge',
    'gh api -X PUT repos/o/r/pulls/588/update-branch',
  ])('does not count a read of the merge state, or another write: %s', (command) => {
    const routed = '{"name":"Skill","input":{"skill":"route"}}\n';

    expect(run(routed + JSON.stringify({ name: 'Bash', input: { command } }))).toBe(PASS);
  });

  it('does not count a merge a command only quotes, in a heredoc or a string', () => {
    const routed = '{"name":"Skill","input":{"skill":"route"}}\n';
    const merge = 'gh api -X PUT repos/o/r/pulls/588/merge';

    for (const command of [`cat > n.md <<'EOF'\n${merge}\nEOF`, `echo "${merge}"`]) {
      expect(run(routed + JSON.stringify({ name: 'Bash', input: { command } }))).toBe(PASS);
    }
  });

  it('reads main again after a merge, so the spec that merge carried frames nothing new', () => {
    const world = fakeWorld({
      transcript: '{"command":"gh api -X PUT repos/o/r/pulls/588/merge"}',
      addedSpecs: 'docs/features/pragma/x/spec/spec.md\n',
    });
    let isMainFresh = false;
    const behind: HookWorld = {
      ...world,
      run: (command, args) => {
        if ([command, ...args].join(' ') === 'git fetch -q origin main') isMainFresh = true;
        return isMainFresh && args[0] === 'diff'
          ? { status: 0, stdout: '', stderr: '' }
          : world.run(command, args);
      },
    };

    expect(agentAfterRoute.run(APP_EDIT, behind).kind).toBe('refuse');
  });

  it('fetches nothing while the session has merged nothing', () => {
    const calls: string[] = [];
    const world = fakeWorld({ addedSpecs: 'docs/features/pragma/x/spec/spec.md\n' });
    const watched: HookWorld = {
      ...world,
      run: (command, args) => {
        calls.push(args[0] ?? '');
        return world.run(command, args);
      },
    };

    expect(agentAfterRoute.run(APP_EDIT, watched)).toBe(PASS);
    expect(calls).not.toContain('fetch');
  });

  it('does not count a skill whose name only starts like a framing one', () => {
    const lookalike = fakeWorld({ transcript: '"skill":"router"' });

    expect(agentAfterRoute.run(APP_EDIT, lookalike).kind).toBe('refuse');
  });

  it('reads no transcript when its path is missing, empty or unreadable', () => {
    const routed: HookWorld = { ...NOT_ROUTED, readText: () => '"skill":"route"' };

    expect(agentAfterRoute.run({ ...APP_EDIT, transcript_path: undefined }, routed).kind).toBe(
      'refuse',
    );
    expect(agentAfterRoute.run({ ...APP_EDIT, transcript_path: '' }, routed).kind).toBe('refuse');
    expect(agentAfterRoute.run(APP_EDIT, fakeWorld({})).kind).toBe('refuse');
  });

  it('does not read a blank diff as an added spec', () => {
    expect(agentAfterRoute.run(APP_EDIT, fakeWorld({ addedSpecs: '\n' })).kind).toBe('refuse');
  });

  it('passes on a branch that already adds a spec, even in a resumed session', () => {
    const framed = fakeWorld({ addedSpecs: 'docs/features/pragma/x/spec/spec.md\n' });

    expect(agentAfterRoute.run(APP_EDIT, framed)).toBe(PASS);
  });

  it('passes once a spec is written, before it is committed', () => {
    const written = fakeWorld({ untrackedSpecs: 'docs/features/pragma/x/spec/spec.md\n' });

    expect(agentAfterRoute.run(APP_EDIT, written)).toBe(PASS);
  });
});
