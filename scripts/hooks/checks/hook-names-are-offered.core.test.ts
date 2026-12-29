import { describe, expect, it } from 'vitest';
import { type AgentAction } from '../agent-actions.core.ts';
import { type Check, type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { CHECKS_BY_EVENT } from '../hook-events.ts';
import {
  CANNOT_READ,
  describeBlindChecks,
  hookNamesAreOffered,
  listBlindChecks,
} from './hook-names-are-offered.core.ts';

const CLOUD_TOOLS = [
  'Bash',
  'SendUserFile',
  'mcp__claude-artifacts__publish_files',
  'mcp__claude-artifacts__guide',
  'mcp__claude-code-remote__create_session',
  'mcp__claude-code-remote__send_message',
  'mcp__claude-code-remote__set_session_title',
  'mcp__claude-code-remote__create_trigger',
  'WrapUp',
];

const waiting = (name: string, ...actions: readonly AgentAction[]): Check => ({
  name,
  tools: null,
  actions,
  run: () => PASS,
});
const COPY = waiting('copy', 'publish a page');
const SHOWN = waiting('shown', 'publish a page', 'send a message');
const SWEEP = waiting('sweep', 'end the turn');
const CHECKS = [COPY, SHOWN, SWEEP, { name: 'plain', tools: null, run: () => PASS }];

function transcriptOf(tools: readonly string[], pendingMcpServers: readonly string[] = []): string {
  const lists = [
    { type: 'prompt_snapshot', tools: tools.map((name) => ({ name })) },
    { type: 'deferred_tools_delta', addedNames: [], pendingMcpServers },
  ];
  return lists.map((attachment) => JSON.stringify({ attachment })).join('\n');
}

function openSession(temporaryDirectory?: string) {
  const markers = new Set<string>();
  const reads: string[] = [];
  const end = (transcript: string | null, extra: Partial<HookInput> = {}) => {
    const world: HookWorld = {
      projectDirectory: '/repo',
      readEnvironment: (name) => (name === 'TMPDIR' ? temporaryDirectory : undefined),
      readText: (path) => {
        reads.push(path);
        return transcript;
      },
      run: (command, args) => {
        const path = args.slice(1).join(' ');
        if (command === 'touch' && args[0] === '--') markers.add(path);
        const isThere = command === 'test' && args[0] === '-e' && markers.has(path);
        return { status: isThere ? 0 : 1, stdout: '', stderr: '' };
      },
    };
    const input: HookInput = {
      hook_event_name: 'Stop',
      transcript_path: '/t.jsonl',
      session_id: 's1',
      ...extra,
    };
    return hookNamesAreOffered(CHECKS).run(input, world);
  };
  return { end, markers, reads };
}

const EVERY_NAME = transcriptOf(['Artifact', 'SendMessage', 'WrapUp']);

// @FollowsBlueprint test-pure-unit
describe('listBlindChecks', () => {
  it('names each check and the action no offered tool does', () => {
    expect(listBlindChecks(CHECKS, new Set(['SendMessage', 'WrapUp']))).toEqual([
      { check: 'copy', action: 'publish a page' },
      { check: 'shown', action: 'publish a page' },
    ]);
  });

  it('is quiet for a name that is absent while another name of its action is there', () => {
    expect(
      listBlindChecks(
        CHECKS,
        new Set(['mcp__claude-artifacts__edit_version', 'SendMessage', 'WrapUp']),
      ),
    ).toEqual([]);
  });

  it('names an action a command can do when its own server offers the tool under another name', () => {
    const checks = [waiting('gate', 'merge a pull request')];
    const blind = [{ check: 'gate', action: 'merge a pull request' }];

    expect(listBlindChecks(checks, new Set(['Bash', 'mcp__github__merge_pr']))).toEqual(blind);
    expect(listBlindChecks(checks, new Set(['mcp__github__merge_pr']))).toEqual(blind);
    expect(listBlindChecks(checks, new Set(['Bash', 'mcp__github__merge_pull_request']))).toEqual(
      [],
    );
    expect(listBlindChecks(checks, new Set(['Bash', 'mcp__gitlab__merge']))).toEqual([]);
  });

  it('tells the agent of a renamed tool that merges', () => {
    const checks = [waiting('gate', 'merge a pull request')];
    const offered = new Set(['Bash', 'mcp__github__merge_pr']);

    expect(describeBlindChecks(listBlindChecks(checks, offered))).toContain(
      '- merge a pull request: gate waits for Bash, mcp__github__merge_pull_request',
    );
  });

  it('finds no blind hook of this repository among the tools of a cloud session', () => {
    expect(listBlindChecks(Object.values(CHECKS_BY_EVENT).flat(), new Set(CLOUD_TOOLS))).toEqual(
      [],
    );
  });

  it.each([
    ['mcp__claude-artifacts__publish_files', ['mockup-copy', 'screens-shown']],
    ['mcp__claude-artifacts__guide', ['mockup-reads-visual-rules']],
    ['mcp__claude-code-remote__create_session', ['kaizen-sweep-is-seeded', 'feature-is-finished']],
    [
      'mcp__claude-code-remote__send_message',
      ['no-relayed-merge-clearance', 'parent-writes-first'],
    ],
    [
      'mcp__claude-code-remote__set_session_title',
      ['session-title-is-the-operators', 'feature-is-finished'],
    ],
    ['mcp__claude-code-remote__create_trigger', ['feature-is-finished']],
    ['WrapUp', ['kaizen-sweep-is-seeded']],
  ])('names the hooks of this repository that %s leaves blind', (missing, names) => {
    const offered = new Set(CLOUD_TOOLS.filter((name) => name !== missing));
    const blind = listBlindChecks(Object.values(CHECKS_BY_EVENT).flat(), offered);

    expect(blind.map(({ check }) => check)).toEqual(names);
  });
});

describe('describeBlindChecks', () => {
  it('says each action once, with the hooks that wait and the names they know', () => {
    expect(describeBlindChecks(listBlindChecks([COPY, SHOWN, SWEEP], new Set()))).toBe(
      [
        '[hook-names-are-offered] These hooks do nothing in this session, because none of its tools has a name they wait for:',
        '- publish a page: copy, shown waits for Artifact, mcp__claude-artifacts__publish_files, mcp__claude-artifacts__publish_version, mcp__claude-artifacts__edit_version, mcp__claude-artifacts__create_from_type',
        '- send a message: shown waits for mcp__claude-code-remote__send_message, mcp__ccd_session_mgmt__send_message, SendMessage',
        'Find the tool that does it in your own tool list. Add its name to scripts/hooks/agent-actions.core.ts and to the PreToolUse matcher of .claude/settings.json, in the pull request of this session. If no tool does it here, say so in one line.',
      ].join('\n'),
    );
  });

  it('says nothing of an action some sessions rightly lack', () => {
    expect(describeBlindChecks([{ check: 'sweep', action: 'end the turn' }])).toBeNull();
  });
});

describe('hookNamesAreOffered', () => {
  it('runs at the end of a turn, whatever tool came last', () => {
    expect(hookNamesAreOffered(CHECKS)).toMatchObject({
      name: 'hook-names-are-offered',
      tools: null,
    });
    expect(CHECKS_BY_EVENT.Stop.map(({ name }) => name)).toContain('hook-names-are-offered');
  });

  it('tells the agent once a session and records every blind hook', () => {
    const { end, reads } = openSession();
    const transcript = transcriptOf(['SendMessage']);
    const blind = listBlindChecks(CHECKS, new Set(['SendMessage']));

    expect(blind).toHaveLength(3);
    expect(end(transcript)).toEqual({ kind: 'block', reason: describeBlindChecks(blind), blind });
    expect(end(transcript)).toBe(PASS);
    expect(reads).toEqual(['/t.jsonl']);
    expect(end(transcript, { session_id: 's2' }).kind).toBe('block');
  });

  it('records a box some sessions lack without a word to the agent', () => {
    expect(openSession().end(transcriptOf(['Artifact', 'SendMessage']))).toEqual({
      kind: 'pass',
      acted: true,
      blind: [{ check: 'sweep', action: 'end the turn' }],
    });
  });

  it('counts itself as run when every name is there, so its own silence means something', () => {
    expect(openSession().end(EVERY_NAME)).toEqual({ kind: 'pass', acted: true, blind: [] });
  });

  it.each([
    ['is missing', null],
    ['holds no list', '{"type":"user"}'],
    ['holds a list that does not parse', '"type":"prompt_snapshot"'],
  ])('says it cannot read the tools when the transcript %s, then judges once it can', (_, bad) => {
    const { end } = openSession();

    expect(end(bad)).toEqual({ kind: 'block', reason: CANNOT_READ });
    expect(CANNOT_READ).toMatch(/^\[hook-names-are-offered\] cannot read the tools /u);
    expect(end(bad)).toBe(PASS);
    expect(end(transcriptOf(['SendMessage'])).kind).toBe('block');
  });

  it('waits for the next turn when a name is absent while a server still connects', () => {
    const { end } = openSession();

    expect(end(transcriptOf(['SendMessage'], ['claude-artifacts']))).toBe(PASS);
    expect(end(transcriptOf(['SendMessage'])).kind).toBe('block');
  });

  it('does not wait for a server when every name is there', () => {
    const transcript = transcriptOf(['Artifact', 'SendMessage', 'WrapUp'], ['Slack']);

    expect(openSession().end(transcript)).toMatchObject({ acted: true });
  });

  it('never holds a turn a stop hook already continued', () => {
    const { end, reads } = openSession();

    expect(end(transcriptOf([]), { stop_hook_active: true })).toBe(PASS);
    expect(reads).toEqual([]);
  });

  it('marks a session with no id as unknown', () => {
    const { markers } = openSession();
    const world: HookWorld = {
      projectDirectory: '/repo',
      readEnvironment: () => undefined,
      readText: () => EVERY_NAME,
      run: (command, args) => {
        if (command === 'touch') markers.add(String(args[1]));
        return { status: 1, stdout: '', stderr: '' };
      },
    };
    hookNamesAreOffered(CHECKS).run({ hook_event_name: 'Stop' }, world);

    expect([...markers]).toEqual(['/tmp/hook-names-are-offered-read-unknown']);
  });

  it.each([
    ['/scratch', '/scratch'],
    ['', '/tmp'],
    [undefined, '/tmp'],
  ])('keeps its markers in the temporary directory, %s', (temporaryDirectory, directory) => {
    const { end, markers } = openSession(temporaryDirectory);
    end(null);
    end(EVERY_NAME);

    expect([...markers]).toEqual([
      `${directory}/hook-names-are-offered-unreadable-s1`,
      `${directory}/hook-names-are-offered-read-s1`,
    ]);
  });
});
