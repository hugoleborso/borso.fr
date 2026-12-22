// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';
import { listCommandSpans } from '../shell-command.core.ts';

const RULE = 'npx-runs-pnpm-exec';
const NPX_WORD = /\bnpx(?:\s+(?:--yes|-y))*\s+/u;

export const npxRunsPnpmExec: Check = {
  name: RULE,
  tools: /^Bash$/u,
  run(input) {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const instead = listCommandSpans(command)
      .filter(({ words }) => words[0] === 'npx')
      .toReversed()
      .reduce(
        (text, { start, end }) =>
          `${text.slice(0, start)}${text.slice(start, end).replace(NPX_WORD, 'pnpm exec ')}${text.slice(end)}`,
        command,
      );
    if (instead === command) return PASS;
    return refuse(RULE, 'ran npx, which downloads a tool the workspace does not install', [
      'npx downloads any name it cannot find in node_modules, Prettier included, which reformats files oxfmt owns.',
      'A package script may already name this step, such as typecheck, lint, test:core or format: `pnpm run` lists them.',
      'Otherwise send this instead, which runs only what the workspace installed:',
      instead,
    ]);
  },
};
