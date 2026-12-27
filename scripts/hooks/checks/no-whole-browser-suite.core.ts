// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';
import { listShellCalls } from '../shell-command.core.ts';

const RULE = 'no-whole-browser-suite';
const RUNNERS: ReadonlySet<string> = new Set(['pnpm', 'vitest']);
const BROWSER_SCRIPT = 'test:browser';
const BROWSER_CONFIG = /(?:^|[/=])vitest\.browser\.config\.ts$/u;

function isWholeSuite(words: readonly string[]): boolean {
  const configAt = words.findIndex((word) => BROWSER_CONFIG.test(word));
  const startAt = configAt === -1 ? words.indexOf(BROWSER_SCRIPT) : words.lastIndexOf('run');
  if (startAt === -1) return false;
  return words
    .slice(startAt + 1)
    .every((word) => word.startsWith('--') || BROWSER_CONFIG.test(word));
}

export const noWholeBrowserSuite: Check = {
  name: RULE,
  tools: /^Bash$/u,
  run(input) {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const isRefused = listShellCalls(command).some(
      ({ name, words }) => RUNNERS.has(name) && isWholeSuite(words.map(({ value }) => value)),
    );
    if (!isRefused) return PASS;
    return refuse(RULE, 'ran a whole browser suite, which CI runs on the pull request', [
      'CI runs every browser file on the pull request. Run the ones that measure what you changed:',
      '  pnpm --filter <pkg> run test:browser <file>',
      'After a red run, rerun the red tests alone:',
      '  pnpm --filter <pkg> run test:browser <file> -t "<test name>"',
    ]);
  },
};
