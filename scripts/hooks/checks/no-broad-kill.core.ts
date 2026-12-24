// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse, type Verdict } from '../check.core.ts';
import { stripStringBodies } from '../shell-command.core.ts';

const RULE = 'no-broad-kill';
const NAME_KILL =
  /(?<=^|[;&|\s])(?:pkill(?!(?:\s+-(?:\d+|[A-Z]+))?\s+-P\s*(?:\d+|\$\$|\$\{?\w+\}?|\$\(cat [^()]*\))\s*(?:2?>|[;&|\n)]|$))|killall|killall5)(?:[^\S\n][^;&|\n]*)?(?=[;&|\n]|$)|pgrep[^|\n]*\|[^\S\n]*xargs[^\S\n]+(?:-\S+[^\S\n]+)*kill/mu;
const PORT_NAMED = /(?:\bport[=\s]+|http\.server\s+|localhost:|127\.0\.0\.1:)(\d{2,5})(?!\d)/u;
const BROWSER_CLOSE_ALL =
  /(^|[;&|\s])agent-browser([^\S\n]+[^;&|\n]*)?[^\S\n]close[^\S\n]+([^;&|\n]*[^\S\n])?--all(\s|$)/mu;
const STOP_BY_OWNER = [
  'Main session, started it with run_in_background? Stop it with TaskStop and its task id.',
  'A dev server: scripts/dev-server.sh start <app>, then scripts/dev-server.sh stop <app>.',
  'It owns its process group, so stop takes pnpm, concurrently and every server they started, and nothing else.',
  'Any other process: kill the pid you started, never a name, and `pkill -P <pid>` its children.',
];

function refuseNameKill(segment: string, remedy: readonly string[]): Verdict {
  return refuse(RULE, `reached for \`${segment}\` on a machine other agents share`, [
    "A kill by name, pgrep piped into xargs kill included, reaches every process whose command line contains the pattern, other agents' too.",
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
    const kill = NAME_KILL.exec(commandToRun);
    if (kill !== null) {
      const typed = [...command.matchAll(new RegExp(NAME_KILL, 'gmu'))]
        .map(([match]) => match)
        .find((match) => stripStringBodies(match) === kill[0]);
      const segment = (typed ?? kill[0]).trim();
      const port = PORT_NAMED.exec(segment)?.[1];
      if (port === undefined) return refuseNameKill(segment, STOP_BY_OWNER);
      const stop = `{ kill $(lsof -t -iTCP:${port} -sTCP:LISTEN) 2>/dev/null || echo "nothing listens on port ${port}"; }`;
      return refuseNameKill(segment, [
        `\`${segment}\` names port ${port}, so stopping the one process listening there stops no other agent's.`,
        'Send this instead:',
        command.replace(segment, stop),
      ]);
    }
    if (!BROWSER_CLOSE_ALL.test(commandToRun)) return PASS;
    return refuse(RULE, 'reached for agent-browser close --all on a machine other agents share', [
      "agent-browser close --all closes every agent's browser session, not only yours.",
      'Close the session you opened: agent-browser --session <name> close, or agent-browser close for the default one.',
    ]);
  },
};
