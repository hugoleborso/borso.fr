import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { noBroadKill } from './no-broad-kill.core.ts';

const WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};

const SHARED_MACHINE_LINES = [
  '[no-broad-kill] This machine is shared with other agents and with long-running measurements.',
  '[no-broad-kill] Main session, started it with run_in_background? Stop it with TaskStop and its task id.',
  '[no-broad-kill] A dev server: scripts/dev-server.sh start <app>, then scripts/dev-server.sh stop <app>.',
  '[no-broad-kill] It owns its process group, so stop takes pnpm, concurrently and every server they started, and nothing else.',
  '[no-broad-kill] Any other process: kill the pid you started, never a name, and `pkill -P <pid>` its children.',
];

function buildInput(command: unknown): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } };
}

// @FollowsBlueprint test-pure-unit
describe('noBroadKill', () => {
  it('answers Bash calls only, like its settings matcher', () => {
    expect(noBroadKill.tools?.test('Bash')).toBe(true);
    expect(noBroadKill.tools?.test('Write')).toBe(false);
  });

  it("refuses pkill, because a name pattern also matches other agents' processes", () => {
    expect(noBroadKill.run(buildInput('pkill -f vite'), WORLD)).toEqual({
      kind: 'refuse',
      rule: 'no-broad-kill',
      summary: 'reached for `pkill -f vite` on a machine other agents share',
      lines: [
        "[no-broad-kill] A kill by name, pgrep piped into xargs kill included, reaches every process whose command line contains the pattern, other agents' too.",
        ...SHARED_MACHINE_LINES,
      ],
    });
  });

  it.each([
    ['behind sudo', 'sudo killall node', 'killall node'],
    ['after a chain', 'ls; killall5 -9', 'killall5 -9'],
    ['on a later line', 'echo start\npkill vitest', 'pkill vitest'],
    ['before a chain', 'git commit -m "x"; pkill -f "vite" && ls', 'pkill -f "vite"'],
    [
      'on the children of a named process',
      'pkill -P $(pgrep -f vitest); ls',
      'pkill -P $(pgrep -f vitest)',
    ],
    ['on a name among the children of a pid', 'pkill -P 14401 node', 'pkill -P 14401 node'],
    ['with a separator inside its quotes', 'pkill -f "vite;x"', 'pkill -f ""'],
    [
      'after an echo that names it',
      'echo " pkill -f x"; pkill -f "vite 5199"',
      'pkill -f "vite 5199"',
    ],
  ])(
    'refuses a name kill %s and quotes it as typed, since a logged command is cut',
    (_shape, command, kill) => {
      const summary = `reached for \`${kill}\` on a machine other agents share`;
      expect(noBroadKill.run(buildInput(command), WORLD)).toMatchObject({ summary });
    },
  );

  it.each([
    ['a vite port flag', 'pkill -f "vite --port 5190 --strictPort"; sleep 1', '5190', '; sleep 1'],
    [
      'an http.server port',
      '(python3 -m http.server 5391 &); pkill -f "http.server 5391"',
      '5391',
      '',
    ],
    ['a port in words', "pgrep -f 'port 4199' | xargs kill; ls", '4199', '; ls'],
    ['a localhost URL', 'pkill -f localhost:4174 ; ls', '4174', ' ; ls'],
    [
      'a pgrep into xargs',
      'pgrep -f "vite --port=5197" | xargs kill && echo done',
      '5197',
      ' && echo done',
    ],
  ])(
    'refuses a name kill on %s and quotes a stop of the one process on that port',
    (_shape, command, port, tail) => {
      const verdict = noBroadKill.run(buildInput(command), WORLD);
      const stop = `{ kill $(lsof -t -iTCP:${port} -sTCP:LISTEN) 2>/dev/null || echo "nothing listens on port ${port}"; }`;
      const lines = verdict.kind === 'refuse' ? verdict.lines : [];
      expect(lines.at(-3)).toContain(`names port ${port}`);
      expect(lines.at(-2)).toBe('[no-broad-kill] Send this instead:');
      expect(lines.at(-1)?.endsWith(`${stop}${tail}`)).toBe(true);
      const quoted = lines.at(-1)?.replace('[no-broad-kill] ', '');
      expect(noBroadKill.run(buildInput(quoted), WORLD)).toBe(PASS);
    },
  );

  it('refuses pgrep piped into xargs kill, which is pkill spelled differently', () => {
    expect(noBroadKill.run(buildInput('pgrep -f vitest | xargs -r kill'), WORLD)).toEqual({
      kind: 'refuse',
      rule: 'no-broad-kill',
      summary: 'reached for `pgrep -f vitest | xargs -r kill` on a machine other agents share',
      lines: [
        "[no-broad-kill] A kill by name, pgrep piped into xargs kill included, reaches every process whose command line contains the pattern, other agents' too.",
        ...SHARED_MACHINE_LINES,
      ],
    });
  });

  it("refuses agent-browser close --all, which ends every agent's browser session", () => {
    expect(noBroadKill.run(buildInput('agent-browser close --all'), WORLD)).toEqual({
      kind: 'refuse',
      rule: 'no-broad-kill',
      summary: 'reached for agent-browser close --all on a machine other agents share',
      lines: [
        "[no-broad-kill] agent-browser close --all closes every agent's browser session, not only yours.",
        '[no-broad-kill] Close the session you opened: agent-browser --session <name> close, or agent-browser close for the default one.',
      ],
    });
  });

  it('refuses close --all with flags on either side of close', () => {
    expect(
      noBroadKill.run(buildInput('agent-browser --session a close --force --all'), WORLD).kind,
    ).toBe('refuse');
  });

  it.each([
    ['a quoted label naming pkill', 'echo "never run pkill here"'],
    ['a heredoc body naming killall', "cat > notes.md <<'EOF'\nkillall is banned\nEOF"],
    ['a binary given by path', '/usr/bin/pkill -f vite'],
    ['the children of a pid', 'pkill -P 14401; kill 14401'],
    ['the children of this shell', 'pkill -P $$ 2>/dev/null; ls'],
    ['the children of a signalled pid', 'pkill -TERM -P 14401'],
    ['the children of a pid in a variable', 'pkill -P $P'],
    ['the children of a pid in braces', 'pkill -9 -P ${SERVER_PID} && ls'],
    ['the children of a pid kept in a file', 'kill $(cat $S/pid); pkill -P $(cat $S/pid); ls'],
    ['pgrep on one line and xargs kill on the next', 'pgrep -f vite |\nxargs kill'],
    ['closing your own browser session', 'agent-browser --session a close'],
    ['--all after the chain ends', 'agent-browser close; ls --all'],
    ['an ordinary process listing', 'ps aux | grep node'],
  ])('lets %s through', (_shape, command) => {
    expect(noBroadKill.run(buildInput(command), WORLD)).toBe(PASS);
  });

  it('passes a call with no command or a command that is not text', () => {
    expect(noBroadKill.run(buildInput(''), WORLD)).toBe(PASS);
    expect(noBroadKill.run(buildInput(null), WORLD)).toBe(PASS);
    expect(noBroadKill.run({ hook_event_name: 'PreToolUse', tool_name: 'Bash' }, WORLD)).toBe(PASS);
  });
});
