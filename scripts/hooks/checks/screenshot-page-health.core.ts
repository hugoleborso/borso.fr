// @FollowsBlueprint utils-pure-module
import { type Check, PASS } from '../check.core.ts';
import { listShellCalls } from '../shell-command.core.ts';

const BROWSER = 'agent-browser';
const SCREENSHOT = 'screenshot';
const PAGE_HEALTH = 'scripts/browser/page-health.sh';
const PAGE_IS_BROKEN = 1;

function listBrowserFlagsBeforeScreenshots(command: string): string[][] {
  return listShellCalls(command).flatMap(({ name, words }) => {
    const values = words.map(({ value }) => value);
    const subcommand = values.indexOf(SCREENSHOT);
    return name === BROWSER && subcommand >= 0 ? [values.slice(0, subcommand)] : [];
  });
}

export const screenshotPageHealth: Check = {
  name: 'screenshot-page-health',
  tools: /^Bash$/u,
  run(input, world) {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const reports = listBrowserFlagsBeforeScreenshots(command).flatMap((flags) => {
      const health = world.run(`${world.projectDirectory}/${PAGE_HEALTH}`, flags);
      return health.status === PAGE_IS_BROKEN ? [health.stdout.trim()] : [];
    });
    if (reports.length === 0) return PASS;
    return {
      kind: 'context',
      text: `[page-health] The page in that screenshot is broken, whatever the picture shows. A validation row this screenshot evidences FAILs, and an implementation slice is not done:

${reports.join('\n')}`,
    };
  },
};
