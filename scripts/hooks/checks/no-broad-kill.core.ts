// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse, type Verdict } from '../check.core.ts';
import { stripStringBodies } from '../shell-command.core.ts';

const RULE = 'no-broad-kill';
const NAME_KILL = /(?<=^|[;&|\s])(?:pkill|killall|killall5)(?:[^\S\n][^;&|\n]*)?(?=[;&|\n]|$)/mu;
const PGREP_INTO_XARGS_KILL = /pgrep[^|\n]*\|[^\S\n]*xargs[^\S\n]+(-\S+[^\S\n]+)*kill/u;
const PORT_NAMED = /(?:--port[=\s]+|http\.server\s+|localhost:|127\.0\.0\.1:)(\d{2,5})(?!\d)/u;
const BROWSER_CLOSE_ALL =
  /(^|[;&|\s])agent-browser([^\S\n]+[^;&|\n]*)?[^\S\n]close[^\S\n]+([^;&|\n]*[^\S\n])?--all(\s|$)/mu;
const NAME_KILLS = [
  [
    NAME_KILL,
    "pkill / killall matches every process whose command line contains the pattern, including other agents'.",
  ],
  [
    PGREP_INTO_XARGS_KILL,
    'pgrep piped into xargs kill is pkill spelled differently, with the same blast radius.',
  ],
] as const;

const STOP_BY_OWNER = [
  'Main session, started it with run_in_background? Stop it with TaskStop and its task id.',
  'A dev server: scripts/dev-server.sh start <app>, then scripts/dev-server.sh stop <app>.',
  'It owns its process group, so stop takes pnpm, concurrently and every server they started, and nothing else.',
  'Any other process: kill the pid you started, never a name.',
];

function refuseNameKill(segment: string, reason: string, remedy: readonly string[]): Verdict {
  return refuse(RULE, `reached for \`${segment}\` on a machine other agents share`, [
    reason,
    'This machine is shared with other agents and with long-running measurements.',
    ...remedy,
  ]);
}

export const noBroadKill: Check = {
  name: RULE,
  tools: /^Bash$/u,
  run(input) {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const commandToRun = stripStringBodies(command);
    for (const [pattern, reason] of NAME_KILLS) {
      const kill = pattern.exec(commandToRun);
      if (kill === null) continue;
      const segment = [...command.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))]
        .map(([match]) => match)
        .find((match) => stripStringBodies(match) === kill[0]);
      const typed = (segment ?? kill[0]).trim();
      const port = PORT_NAMED.exec(typed)?.[1];
      if (port === undefined) return refuseNameKill(typed, reason, STOP_BY_OWNER);
      const stop = `{ kill $(lsof -t -iTCP:${port} -sTCP:LISTEN) 2>/dev/null || echo "nothing listens on port ${port}"; }`;
      return refuseNameKill(typed, reason, [
        `\`${typed}\` names port ${port}, so stopping the one process listening there stops no other agent's.`,
        'Send this instead:',
        command.replace(typed, stop),
      ]);
    }
    if (!BROWSER_CLOSE_ALL.test(commandToRun)) return PASS;
    return refuse(RULE, 'reached for agent-browser close --all on a machine other agents share', [
      "agent-browser close --all closes every agent's browser session, not only yours.",
      'Close the session you opened: agent-browser --session <name> close, or agent-browser close for the default one.',
    ]);
  },
};
